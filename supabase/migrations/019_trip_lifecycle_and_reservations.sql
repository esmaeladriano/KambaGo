-- Lifecycle, departure scheduling, route identity and reservation history.
-- Existing departure times are conservatively backfilled from created_at:
-- old trips are not advertised as newly scheduled future trips.

alter table public.trips
  add column if not exists departure_at timestamptz,
  add column if not exists route_id uuid;

update public.trips
set departure_at = created_at
where departure_at is null;

with unique_route_matches as (
  select
    t.id as trip_id,
    (array_agg(r.id order by r.id))[1] as route_id
  from public.trips t
  join public.routes r
    on public.normalize_place_name(r.origin_name)
       = public.normalize_place_name(t.origin_name)
   and public.normalize_place_name(r.destination_name)
       = public.normalize_place_name(t.destination_name)
  where t.route_id is null
  group by t.id
  having count(*) = 1
)
update public.trips t
set route_id = matches.route_id
from unique_route_matches matches
where t.id = matches.trip_id;

do $$
declare
  v_ambiguous_routes bigint;
begin
  select count(*) into v_ambiguous_routes
  from (
    select t.id
    from public.trips t
    join public.routes r
      on public.normalize_place_name(r.origin_name)
         = public.normalize_place_name(t.origin_name)
     and public.normalize_place_name(r.destination_name)
         = public.normalize_place_name(t.destination_name)
    where t.route_id is null
    group by t.id
    having count(*) > 1
  ) ambiguous;
  if v_ambiguous_routes > 0 then
    raise exception
      'Migration 019 bloqueada: % viagens correspondem a mais de um corredor; mapear route_id sem alterar nomes históricos.',
      v_ambiguous_routes;
  end if;
end;
$$;

alter table public.trips
  alter column departure_at set not null,
  add constraint trips_route_id_fkey
    foreign key (route_id) references public.routes(id) on delete restrict not valid;

alter table public.trips
  validate constraint trips_route_id_fkey;

create index if not exists idx_trips_route_departure_open
  on public.trips (route_id, departure_at)
  where status in ('solicitada', 'aceite');

alter table public.fare_rules
  add column if not exists valid_from timestamptz,
  add column if not exists valid_until timestamptz;

update public.fare_rules
set valid_from = created_at
where valid_from is null;

alter table public.fare_rules
  alter column valid_from set not null,
  add constraint fare_rules_validity_check
    check (valid_until is null or valid_until > valid_from) not valid;

alter table public.fare_rules
  validate constraint fare_rules_validity_check;

alter table public.fare_rules
  drop constraint if exists fare_rules_route_id_key;

create unique index if not exists idx_fare_rules_one_open_version_per_route
  on public.fare_rules (route_id)
  where is_active and valid_until is null;

insert into public.app_settings (key, value_json)
values ('max_departure_days', '30'::jsonb)
on conflict (key) do nothing;

alter table public.trip_passengers
  add column if not exists status text not null default 'aceite',
  add column if not exists no_show_at timestamptz,
  add column if not exists cancelled_at timestamptz,
  add constraint trip_passengers_status_check
    check (status in ('aceite', 'embarcado', 'no_show', 'cancelada')) not valid;

alter table public.trip_passengers
  validate constraint trip_passengers_status_check;

alter table public.profiles
  add column if not exists requires_admin_review boolean not null default false,
  add column if not exists admin_review_reason text,
  add column if not exists review_flagged_at timestamptz;

create table if not exists public.mobility_incidents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  trip_id uuid not null references public.trips(id) on delete restrict,
  event_type text not null
    check (event_type in ('no_show', 'driver_cancel_after_accept')),
  created_at timestamptz not null default now()
);

create index if not exists idx_mobility_incidents_user_type_date
  on public.mobility_incidents (user_id, event_type, created_at desc);

alter table public.mobility_incidents enable row level security;
create policy "mobility_incidents_select_involved"
on public.mobility_incidents for select
to authenticated
using (
  user_id = auth.uid()
  or public.is_admin()
  or exists (
    select 1 from public.trips t
    where t.id = mobility_incidents.trip_id
      and t.driver_id = auth.uid()
  )
);
revoke insert, update, delete on public.mobility_incidents from public, anon, authenticated;
grant select on public.mobility_incidents to authenticated;

do $$
declare
  v_conflicting_vehicles bigint;
begin
  select count(*) into v_conflicting_vehicles
  from (
    select vehicle_id
    from public.trips
    where vehicle_id is not null
      and status in ('solicitada', 'aceite', 'a_caminho', 'embarque', 'em_andamento')
    group by vehicle_id
    having count(*) > 1
  ) conflicts;
  if v_conflicting_vehicles > 0 then
    raise exception
      'Migration 019 bloqueada: % veículos têm várias viagens activas; resolver conflitos sem apagar viagens.',
      v_conflicting_vehicles;
  end if;
end;
$$;

create unique index if not exists idx_trips_one_active_per_vehicle
  on public.trips (vehicle_id)
  where vehicle_id is not null
    and status in ('solicitada', 'aceite', 'a_caminho', 'embarque', 'em_andamento');

create or replace function public.cancel_pending_trip_requests(
  p_trip_id uuid,
  p_reason text
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_request record;
  v_count integer := 0;
begin
  for v_request in
    update public.trip_requests
    set status = 'cancelada'
    where trip_id = p_trip_id
      and status = 'pendente'
    returning id, passenger_id
  loop
    insert into public.notifications (user_id, title, body, type)
    values (
      v_request.passenger_id,
      'Pedido cancelado',
      p_reason,
      'trip_request_cancelled'
    );
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke all on function public.cancel_pending_trip_requests(uuid, text) from public, anon, authenticated;

create or replace function public.create_trip(
  p_route_id uuid,
  p_departure_at timestamptz,
  total_fare_kz integer,
  seats integer
)
returns public.trips
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
  v_vehicle public.vehicles;
  v_route public.routes;
  v_rule public.fare_rules;
  v_trip public.trips;
  v_max_departure_days integer;
begin
  if v_uid is null then
    raise exception 'Autenticação obrigatória.';
  end if;
  if p_route_id is null or p_departure_at is null
     or total_fare_kz is null or seats is null or seats < 1 then
    raise exception 'Corredor, partida, preço e lugares são obrigatórios.';
  end if;
  if p_departure_at <= now() then
    raise exception 'A partida tem de estar no futuro.';
  end if;

  select greatest((s.value_json #>> '{}')::integer, 1)
  into v_max_departure_days
  from public.app_settings s
  where s.key = 'max_departure_days';
  if v_max_departure_days is null
     or p_departure_at > now() + make_interval(days => v_max_departure_days) then
    raise exception 'A partida excede a janela máxima configurada.';
  end if;

  select p.* into v_profile
  from public.profiles p
  where p.id = v_uid
  for update;
  if not found or v_profile.role <> 'driver'
     or v_profile.account_status <> 'ativa' then
    raise exception 'Apenas motoristas activos podem publicar viagens.';
  end if;

  select v.* into v_vehicle
  from public.vehicles v
  where v.driver_id = v_uid and v.is_verified
  order by v.created_at desc
  limit 1
  for update;
  if not found then
    raise exception 'É necessário um veículo aprovado.';
  end if;
  if seats > v_vehicle.legal_capacity then
    raise exception 'Lugares excedem a capacidade legal do veículo.';
  end if;
  if exists (
    select 1 from public.trips t
    where t.vehicle_id = v_vehicle.id
      and t.status in ('solicitada', 'aceite', 'a_caminho', 'embarque', 'em_andamento')
  ) then
    raise exception 'O veículo já tem uma viagem activa.';
  end if;

  select r.* into v_route
  from public.routes r
  where r.id = p_route_id and r.is_active
  for share;
  if not found then
    raise exception 'Corredor inexistente ou inactivo.';
  end if;

  select fr.* into v_rule
  from public.fare_rules fr
  where fr.route_id = p_route_id
    and fr.is_active
    and fr.valid_from <= p_departure_at
    and (fr.valid_until is null or p_departure_at < fr.valid_until)
  order by fr.valid_from desc
  limit 1
  for share;
  if not found then
    raise exception 'Não existe tarifa vigente para a data da viagem.';
  end if;
  if total_fare_kz not between v_rule.min_fare_kz and v_rule.max_fare_kz then
    raise exception 'Preço fora dos limites da tarifa vigente.';
  end if;

  insert into public.trips (
    driver_id, vehicle_id, route_id, departure_at, published_seats, status,
    origin_name, origin_lat, origin_lng, destination_name, destination_lat,
    destination_lng, max_detour_meters, total_estimated_kz, available_seats
  ) values (
    v_uid, v_vehicle.id, v_route.id, p_departure_at, seats, 'solicitada',
    v_route.origin_name, v_route.origin_lat, v_route.origin_lng,
    v_route.destination_name, v_route.destination_lat, v_route.destination_lng,
    v_route.max_detour_meters, total_fare_kz, seats
  )
  returning * into v_trip;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    v_uid, 'trip_created', 'trips', v_trip.id::text,
    jsonb_build_object(
      'route_id', p_route_id,
      'departure_at', p_departure_at,
      'total_fare_kz', total_fare_kz,
      'published_seats', seats
    )
  );
  return v_trip;
end;
$$;

drop function if exists public.create_trip(text, text, integer, integer);
revoke all on function public.create_trip(uuid, timestamptz, integer, integer) from public, anon;
grant execute on function public.create_trip(uuid, timestamptz, integer, integer) to authenticated;

create or replace function public.create_fare_rule_version(
  p_route_id uuid,
  p_min_fare_kz integer,
  p_max_fare_kz integer,
  p_valid_from timestamptz
)
returns public.fare_rules
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_rule public.fare_rules;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Apenas administradores podem gerir tarifas.';
  end if;
  if p_route_id is null or p_min_fare_kz <= 0
     or p_max_fare_kz < p_min_fare_kz or p_valid_from is null
     or p_valid_from <= now() then
    raise exception 'Versão de tarifa inválida; a vigência tem de começar no futuro.';
  end if;

  perform 1 from public.routes r where r.id = p_route_id for update;
  if not found then
    raise exception 'Corredor não encontrado.';
  end if;

  if exists (
    select 1 from public.fare_rules fr
    where fr.route_id = p_route_id
      and fr.is_active
      and fr.valid_until is null
      and p_valid_from <= fr.valid_from
  ) then
    raise exception 'A nova tarifa tem de começar depois da versão actual.';
  end if;

  update public.fare_rules
  set valid_until = p_valid_from,
      is_active = false,
      updated_at = now()
  where route_id = p_route_id
    and is_active
    and valid_until is null;

  insert into public.fare_rules (
    route_id, min_fare_kz, max_fare_kz,
    free_cancel_minutes_after_booking, free_cancel_minutes_before_pickup,
    late_cancel_fee_kz, driver_cancel_passenger_fee_kz,
    is_active, valid_from
  ) values (
    p_route_id, p_min_fare_kz, p_max_fare_kz,
    5, 15, 0, 0, true, p_valid_from
  )
  returning * into v_rule;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    auth.uid(), 'fare_rule_version_created', 'fare_rules', v_rule.id::text,
    jsonb_build_object(
      'route_id', p_route_id,
      'min_fare_kz', p_min_fare_kz,
      'max_fare_kz', p_max_fare_kz,
      'valid_from', p_valid_from
    )
  );
  return v_rule;
end;
$$;
revoke all on function public.create_fare_rule_version(uuid, integer, integer, timestamptz) from public, anon;
grant execute on function public.create_fare_rule_version(uuid, integer, integer, timestamptz) to authenticated;

revoke insert, update, delete on public.fare_rules from public, anon, authenticated;
grant select on public.fare_rules to authenticated;

create or replace function public.request_shared_trip(
  p_trip_id uuid,
  p_destination_name text,
  p_seats_requested integer default 1
)
returns public.trip_requests
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
  v_trip public.trips;
  v_driver public.profiles;
  v_vehicle public.vehicles;
  v_request public.trip_requests;
  v_price_step integer;
  v_max_pending integer;
  v_pending_count integer;
  v_occupancy_minutes integer;
  v_price_per_seat integer;
begin
  if v_uid is null then
    raise exception 'Autenticação obrigatória.';
  end if;
  if p_trip_id is null or p_seats_requested is null
     or p_seats_requested not between 1 and 20
     or nullif(trim(coalesce(p_destination_name, '')), '') is null then
    raise exception 'Pedido de viagem inválido.';
  end if;

  select p.* into v_profile
  from public.profiles p where p.id = v_uid for update;
  if not found or v_profile.role <> 'passenger'
     or v_profile.account_status <> 'ativa' or not v_profile.email_verified then
    raise exception 'Apenas passageiros activos e verificados podem solicitar viagens.';
  end if;

  select greatest((s.value_json #>> '{}')::integer, 1) into v_price_step
  from public.app_settings s where s.key = 'price_rounding_step_kz';
  select greatest((s.value_json #>> '{}')::integer, 0) into v_max_pending
  from public.app_settings s where s.key = 'max_pending_requests';
  select greatest((s.value_json #>> '{}')::integer, 1) into v_occupancy_minutes
  from public.app_settings s where s.key = 'passenger_trip_occupancy_minutes';
  if v_price_step is null or v_max_pending is null or v_occupancy_minutes is null then
    raise exception 'Configuração de reservas ou preço indisponível.';
  end if;

  select count(*) into v_pending_count
  from public.trip_requests r
  where r.passenger_id = v_uid and r.status = 'pendente';
  if v_pending_count >= v_max_pending then
    raise exception 'Atingiu o limite de pedidos pendentes.';
  end if;

  select t.* into v_trip
  from public.trips t where t.id = p_trip_id for update;
  if not found or v_trip.status not in ('solicitada', 'aceite')
     or v_trip.available_seats < p_seats_requested
     or v_trip.departure_at <= now() then
    raise exception 'A viagem já não está aberta.';
  end if;
  if public.normalize_place_name(p_destination_name)
     <> public.normalize_place_name(v_trip.destination_name) then
    raise exception 'O destino deve corresponder ao corredor completo da viagem.';
  end if;
  if exists (
    select 1
    from public.trip_passengers tp
    join public.trips existing_trip on existing_trip.id = tp.trip_id
    where tp.passenger_id = v_uid
      and tp.status = 'aceite'
      and existing_trip.id <> v_trip.id
      and existing_trip.status in ('solicitada', 'aceite', 'a_caminho', 'embarque', 'em_andamento')
      and existing_trip.departure_at
          < v_trip.departure_at + make_interval(mins => v_occupancy_minutes)
      and existing_trip.departure_at + make_interval(mins => v_occupancy_minutes)
          > v_trip.departure_at
  ) then
    raise exception 'Já tem uma reserva aceite numa janela de viagem sobreposta.';
  end if;
  if exists (
    select 1 from public.trip_requests r
    where r.trip_id = p_trip_id and r.passenger_id = v_uid
      and r.status in ('pendente', 'aceite')
  ) then
    raise exception 'Já existe um pedido activo para esta viagem.';
  end if;

  select p.* into v_driver from public.profiles p where p.id = v_trip.driver_id;
  if not found then
    raise exception 'Motorista da viagem não encontrado.';
  end if;
  select v.* into v_vehicle from public.vehicles v where v.id = v_trip.vehicle_id;
  if not found or v_driver.role <> 'driver'
     or v_driver.account_status <> 'ativa'
     or v_vehicle.driver_id <> v_trip.driver_id
     or not v_vehicle.is_verified then
    raise exception 'Motorista ou veículo indisponível.';
  end if;

  v_price_per_seat := floor(
    (v_trip.total_estimated_kz::numeric / v_trip.published_seats / v_price_step)
  )::integer * v_price_step;

  insert into public.trip_requests (
    trip_id, passenger_id, status, seats_requested, origin_name,
    destination_name, estimated_fare_kz, price_per_seat_kz
  ) values (
    v_trip.id, v_uid, 'pendente', p_seats_requested, v_trip.origin_name,
    v_trip.destination_name, v_price_per_seat * p_seats_requested, v_price_per_seat
  )
  returning * into v_request;

  insert into public.notifications (user_id, title, body, type)
  values (
    v_trip.driver_id, 'Novo pedido de viagem',
    'Um passageiro solicitou ' || p_seats_requested::text || ' lugar(es).',
    'trip_request_created'
  );
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    v_uid, 'trip_request_created', 'trip_requests', v_request.id::text,
    jsonb_build_object(
      'trip_id', v_trip.id,
      'seats_requested', p_seats_requested,
      'price_per_seat_kz', v_price_per_seat
    )
  );
  return v_request;
end;
$$;
revoke all on function public.request_shared_trip(uuid, text, integer) from public, anon;
grant execute on function public.request_shared_trip(uuid, text, integer) to authenticated;

create or replace function public.accept_trip_request(p_request_id uuid)
returns public.trip_requests
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_request public.trip_requests;
  v_trip public.trips;
  v_driver public.profiles;
  v_passenger public.profiles;
  v_vehicle public.vehicles;
  v_occupancy_minutes integer;
  v_fare integer;
begin
  if v_uid is null or p_request_id is null then
    raise exception 'Autenticação e pedido válidos são obrigatórios.';
  end if;

  select r.* into v_request
  from public.trip_requests r where r.id = p_request_id for update;
  if not found or v_request.status <> 'pendente' then
    raise exception 'Pedido inexistente ou já processado.';
  end if;

  select p.* into v_passenger
  from public.profiles p
  where p.id = v_request.passenger_id
  for update;
  if not found or v_passenger.role <> 'passenger'
     or v_passenger.account_status <> 'ativa' or not v_passenger.email_verified then
    raise exception 'Passageiro indisponível.';
  end if;

  select t.* into v_trip
  from public.trips t where t.id = v_request.trip_id for update;
  if not found or v_trip.driver_id <> v_uid then
    raise exception 'Apenas o motorista proprietário pode aceitar este pedido.';
  end if;
  if v_trip.status not in ('solicitada', 'aceite')
     or v_trip.available_seats < v_request.seats_requested
     or v_trip.departure_at <= now() then
    raise exception 'Viagem indisponível, partida ultrapassada ou sem lugares suficientes.';
  end if;

  select p.* into v_driver from public.profiles p where p.id = v_uid;
  if not found or v_driver.role <> 'driver'
     or v_driver.account_status <> 'ativa' then
    raise exception 'Apenas o motorista proprietário activo pode aceitar pedidos.';
  end if;
  select v.* into v_vehicle from public.vehicles v where v.id = v_trip.vehicle_id;
  if not found or v_vehicle.driver_id <> v_uid or not v_vehicle.is_verified then
    raise exception 'O veículo da viagem não está aprovado.';
  end if;

  select greatest((s.value_json #>> '{}')::integer, 1)
  into v_occupancy_minutes
  from public.app_settings s
  where s.key = 'passenger_trip_occupancy_minutes';
  if v_occupancy_minutes is null then
    raise exception 'Configuração da janela de ocupação indisponível.';
  end if;
  if exists (
    select 1
    from public.trip_passengers tp
    join public.trips existing_trip on existing_trip.id = tp.trip_id
    where tp.passenger_id = v_request.passenger_id
      and tp.status = 'aceite'
      and existing_trip.id <> v_trip.id
      and existing_trip.status in ('solicitada', 'aceite', 'a_caminho', 'embarque', 'em_andamento')
      and existing_trip.departure_at
          < v_trip.departure_at + make_interval(mins => v_occupancy_minutes)
      and existing_trip.departure_at + make_interval(mins => v_occupancy_minutes)
          > v_trip.departure_at
  ) then
    raise exception 'Passageiro já tem uma reserva aceite numa janela sobreposta.';
  end if;

  v_fare := v_request.price_per_seat_kz * v_request.seats_requested;
  update public.trip_requests set status = 'aceite'
  where id = p_request_id returning * into v_request;

  insert into public.trip_passengers (
    trip_id, passenger_id, seats, individual_fare_kz,
    price_per_seat_kz, status, boarded_at, no_show_at, cancelled_at
  ) values (
    v_trip.id, v_request.passenger_id, v_request.seats_requested,
    v_fare, v_request.price_per_seat_kz, 'aceite', null, null, null
  )
  on conflict (trip_id, passenger_id) do update
  set seats = excluded.seats,
      individual_fare_kz = excluded.individual_fare_kz,
      price_per_seat_kz = excluded.price_per_seat_kz,
      status = 'aceite',
      boarded_at = null,
      no_show_at = null,
      cancelled_at = null;

  update public.trips
  set available_seats = available_seats - v_request.seats_requested,
      status = 'aceite',
      updated_at = now()
  where id = v_trip.id;

  insert into public.notifications (user_id, title, body, type)
  values (
    v_request.passenger_id, 'Pedido aceite',
    'O motorista aceitou o seu pedido. Preço por lugar: '
      || v_request.price_per_seat_kz::text || ' Kz.',
    'trip_request_accepted'
  );
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    v_uid, 'trip_request_accepted', 'trip_requests', v_request.id::text,
    jsonb_build_object(
      'trip_id', v_trip.id,
      'passenger_id', v_request.passenger_id,
      'seats', v_request.seats_requested,
      'price_per_seat_kz', v_request.price_per_seat_kz,
      'individual_fare_kz', v_fare
    )
  );
  return v_request;
end;
$$;
revoke all on function public.accept_trip_request(uuid) from public, anon;
grant execute on function public.accept_trip_request(uuid) to authenticated;

create or replace function public.cancel_accepted_request(p_request_id uuid)
returns public.trip_requests
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_request public.trip_requests;
  v_trip public.trips;
  v_profile public.profiles;
begin
  if v_uid is null or p_request_id is null then
    raise exception 'Autenticação e pedido válidos são obrigatórios.';
  end if;

  select r.* into v_request
  from public.trip_requests r where r.id = p_request_id for update;
  if not found or v_request.passenger_id <> v_uid
     or v_request.status <> 'aceite' then
    raise exception 'Apenas o passageiro dono pode cancelar uma reserva aceite.';
  end if;
  select p.* into v_profile from public.profiles p where p.id = v_uid for update;
  if not found or v_profile.role <> 'passenger'
     or v_profile.account_status <> 'ativa' then
    raise exception 'Apenas passageiros activos podem cancelar reservas.';
  end if;
  select t.* into v_trip from public.trips t
  where t.id = v_request.trip_id for update;
  if not found or v_trip.status not in ('solicitada', 'aceite') then
    raise exception 'A reserva já não pode ser cancelada pelo passageiro.';
  end if;

  update public.trip_requests set status = 'cancelada'
  where id = p_request_id returning * into v_request;
  update public.trip_passengers
  set status = 'cancelada', cancelled_at = now()
  where trip_id = v_trip.id
    and passenger_id = v_uid
    and status = 'aceite';
  if not found then
    raise exception 'Reserva activa não encontrada para libertar os lugares.';
  end if;

  update public.trips t
  set available_seats = t.available_seats + v_request.seats_requested,
      status = case when exists (
        select 1 from public.trip_passengers tp
        where tp.trip_id = t.id and tp.status = 'aceite'
      ) then 'aceite'::public.trip_status else 'solicitada'::public.trip_status end,
      updated_at = now()
  where t.id = v_trip.id;

  insert into public.notifications (user_id, title, body, type)
  values (v_trip.driver_id, 'Reserva cancelada',
    'Um passageiro cancelou a sua reserva; os lugares foram libertados.',
    'accepted_request_cancelled');
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    v_uid, 'accepted_request_cancelled', 'trip_requests', v_request.id::text,
    jsonb_build_object('trip_id', v_trip.id, 'seats_released', v_request.seats_requested)
  );
  return v_request;
end;
$$;
revoke all on function public.cancel_accepted_request(uuid) from public, anon;
grant execute on function public.cancel_accepted_request(uuid) to authenticated;

create or replace function public.set_trip_en_route(p_trip_id uuid)
returns public.trips
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
  v_trip public.trips;
  v_passenger record;
begin
  if v_uid is null or p_trip_id is null then
    raise exception 'Autenticação e viagem válidas são obrigatórias.';
  end if;
  select p.* into v_profile from public.profiles p where p.id = v_uid for update;
  if not found or v_profile.role <> 'driver' or v_profile.account_status <> 'ativa' then
    raise exception 'Apenas motoristas activos podem mudar o estado da viagem.';
  end if;
  select t.* into v_trip from public.trips t where t.id = p_trip_id for update;
  if not found or v_trip.driver_id <> v_uid or v_trip.status <> 'aceite' then
    raise exception 'A transição para a caminho requer uma viagem aceite do próprio motorista.';
  end if;
  if not exists (
    select 1 from public.trip_passengers tp
    where tp.trip_id = p_trip_id and tp.status = 'aceite'
  ) then
    raise exception 'A viagem precisa de pelo menos uma reserva aceite.';
  end if;

  update public.trips set status = 'a_caminho', updated_at = now()
  where id = p_trip_id returning * into v_trip;
  perform public.cancel_pending_trip_requests(p_trip_id, 'As entradas para esta viagem foram fechadas.');
  for v_passenger in
    select tp.passenger_id from public.trip_passengers tp
    where tp.trip_id = p_trip_id and tp.status = 'aceite'
  loop
    insert into public.notifications (user_id, title, body, type)
    values (v_passenger.passenger_id, 'Motorista a caminho',
      'O motorista está a caminho. As entradas para a viagem foram fechadas.',
      'trip_en_route');
  end loop;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (v_uid, 'trip_en_route', 'trips', p_trip_id::text, '{}'::jsonb);
  return v_trip;
end;
$$;
revoke all on function public.set_trip_en_route(uuid) from public, anon;
grant execute on function public.set_trip_en_route(uuid) to authenticated;

create or replace function public.open_boarding(p_trip_id uuid)
returns public.trips
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
  v_trip public.trips;
  v_passenger record;
begin
  if v_uid is null or p_trip_id is null then
    raise exception 'Autenticação e viagem válidas são obrigatórias.';
  end if;
  select p.* into v_profile from public.profiles p where p.id = v_uid for update;
  if not found or v_profile.role <> 'driver' or v_profile.account_status <> 'ativa' then
    raise exception 'Apenas motoristas activos podem abrir embarque.';
  end if;
  select t.* into v_trip from public.trips t where t.id = p_trip_id for update;
  if not found or v_trip.driver_id <> v_uid or v_trip.status <> 'a_caminho' then
    raise exception 'A viagem deve estar a caminho para abrir embarque.';
  end if;

  update public.trips set status = 'embarque', updated_at = now()
  where id = p_trip_id returning * into v_trip;
  for v_passenger in
    select tp.passenger_id from public.trip_passengers tp
    where tp.trip_id = p_trip_id and tp.status = 'aceite'
  loop
    insert into public.notifications (user_id, title, body, type)
    values (v_passenger.passenger_id, 'Embarque aberto',
      'O motorista abriu o embarque da viagem.', 'boarding_open');
  end loop;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (v_uid, 'boarding_open', 'trips', p_trip_id::text, '{}'::jsonb);
  return v_trip;
end;
$$;
revoke all on function public.open_boarding(uuid) from public, anon;
grant execute on function public.open_boarding(uuid) to authenticated;

create or replace function public.mark_boarded(p_trip_id uuid, p_passenger_id uuid)
returns public.trip_passengers
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_trip public.trips;
  v_profile public.profiles;
  v_passenger public.profiles;
  v_reservation public.trip_passengers;
begin
  if v_uid is null or p_trip_id is null or p_passenger_id is null then
    raise exception 'Motorista, viagem e passageiro válidos são obrigatórios.';
  end if;
  select p.* into v_profile from public.profiles p where p.id = v_uid for update;
  if not found or v_profile.role <> 'driver' or v_profile.account_status <> 'ativa' then
    raise exception 'Apenas motoristas activos podem registar embarque.';
  end if;
  select t.* into v_trip from public.trips t where t.id = p_trip_id for update;
  if not found or v_trip.driver_id <> v_uid or v_trip.status <> 'embarque' then
    raise exception 'A viagem não está em fase de embarque.';
  end if;
  select p.* into v_passenger from public.profiles p where p.id = p_passenger_id;
  if not found or v_passenger.account_status <> 'ativa' then
    raise exception 'Passageiro indisponível.';
  end if;
  update public.trip_passengers
  set status = 'embarcado', boarded_at = now()
  where trip_id = p_trip_id
    and passenger_id = p_passenger_id
    and status = 'aceite'
    and boarded_at is null
  returning * into v_reservation;
  if not found then
    raise exception 'Reserva aceite não encontrada ou já processada.';
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    v_uid, 'passenger_boarded', 'trip_passengers', v_reservation.id::text,
    jsonb_build_object('trip_id', p_trip_id, 'passenger_id', p_passenger_id)
  );
  return v_reservation;
end;
$$;
revoke all on function public.mark_boarded(uuid, uuid) from public, anon;
grant execute on function public.mark_boarded(uuid, uuid) to authenticated;

create or replace function public.mark_no_show(p_trip_id uuid, p_passenger_id uuid)
returns public.trip_passengers
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_trip public.trips;
  v_profile public.profiles;
  v_passenger public.profiles;
  v_reservation public.trip_passengers;
  v_threshold integer;
  v_window_days integer;
  v_count bigint;
begin
  if v_uid is null or p_trip_id is null or p_passenger_id is null then
    raise exception 'Motorista, viagem e passageiro válidos são obrigatórios.';
  end if;
  select p.* into v_profile from public.profiles p where p.id = v_uid for update;
  if not found or v_profile.role <> 'driver' or v_profile.account_status <> 'ativa' then
    raise exception 'Apenas motoristas activos podem registar ausência.';
  end if;
  select t.* into v_trip from public.trips t where t.id = p_trip_id for update;
  if not found or v_trip.driver_id <> v_uid or v_trip.status <> 'embarque' then
    raise exception 'A viagem não está em fase de embarque.';
  end if;
  select p.* into v_passenger from public.profiles p where p.id = p_passenger_id for update;
  if not found then
    raise exception 'Passageiro não encontrado.';
  end if;
  select greatest((value_json #>> '{}')::integer, 1)
    into v_threshold from public.app_settings where key = 'no_show_review_threshold';
  select greatest((value_json #>> '{}')::integer, 1)
    into v_window_days from public.app_settings where key = 'no_show_review_window_days';
  if v_threshold is null or v_window_days is null then
    raise exception 'Configuração de revisão por ausência indisponível.';
  end if;

  update public.trip_passengers
  set status = 'no_show', no_show_at = now()
  where trip_id = p_trip_id
    and passenger_id = p_passenger_id
    and status = 'aceite'
    and boarded_at is null
  returning * into v_reservation;
  if not found then
    raise exception 'Reserva aceite não encontrada ou já processada.';
  end if;

  insert into public.mobility_incidents (user_id, trip_id, event_type)
  values (p_passenger_id, p_trip_id, 'no_show');
  select count(*) into v_count
  from public.mobility_incidents i
  where i.user_id = p_passenger_id
    and i.event_type = 'no_show'
    and i.created_at >= now() - make_interval(days => v_window_days);
  if v_count >= v_threshold then
    update public.profiles
    set requires_admin_review = true,
        admin_review_reason = 'no_show_threshold',
        review_flagged_at = now()
    where id = p_passenger_id;
  end if;

  insert into public.notifications (user_id, title, body, type)
  values (
    p_passenger_id, 'Ausência registada',
    'A sua ausência foi registada. Não será cobrado por esta viagem.',
    'passenger_no_show'
  );
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    v_uid, 'passenger_no_show', 'trip_passengers', v_reservation.id::text,
    jsonb_build_object('trip_id', p_trip_id, 'passenger_id', p_passenger_id, 'count_30d', v_count)
  );
  return v_reservation;
end;
$$;
revoke all on function public.mark_no_show(uuid, uuid) from public, anon;
grant execute on function public.mark_no_show(uuid, uuid) to authenticated;

create or replace function public.start_trip(p_trip_id uuid)
returns public.trips
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
  v_trip public.trips;
begin
  if v_uid is null or p_trip_id is null then
    raise exception 'Autenticação e viagem válidas são obrigatórias.';
  end if;
  select p.* into v_profile from public.profiles p where p.id = v_uid for update;
  if not found or v_profile.role <> 'driver' or v_profile.account_status <> 'ativa' then
    raise exception 'Apenas motoristas activos podem iniciar viagens.';
  end if;
  select t.* into v_trip from public.trips t where t.id = p_trip_id for update;
  if not found or v_trip.driver_id <> v_uid or v_trip.status <> 'embarque' then
    raise exception 'A viagem deve estar em fase de embarque para iniciar.';
  end if;
  if exists (
    select 1 from public.trip_passengers tp
    where tp.trip_id = p_trip_id and tp.status = 'aceite'
  ) then
    raise exception 'Registe embarque ou ausência de todos os passageiros antes de iniciar.';
  end if;

  update public.trips set status = 'em_andamento', updated_at = now()
  where id = p_trip_id returning * into v_trip;
  insert into public.notifications (user_id, title, body, type)
  select tp.passenger_id, 'Viagem iniciada', 'A sua viagem foi iniciada.', 'trip_started'
  from public.trip_passengers tp
  where tp.trip_id = p_trip_id and tp.status = 'embarcado';
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (v_uid, 'trip_started', 'trips', p_trip_id::text, '{}'::jsonb);
  return v_trip;
end;
$$;
revoke all on function public.start_trip(uuid) from public, anon;
grant execute on function public.start_trip(uuid) to authenticated;

create or replace function public.complete_trip(p_trip_id uuid)
returns public.trips
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
  v_trip public.trips;
  v_passenger record;
  v_total bigint := 0;
  v_payment_count bigint := 0;
begin
  if v_uid is null or p_trip_id is null then
    raise exception 'Autenticação e viagem válidas são obrigatórias.';
  end if;
  select p.* into v_profile from public.profiles p where p.id = v_uid for update;
  if not found or v_profile.role <> 'driver' or v_profile.account_status <> 'ativa' then
    raise exception 'Apenas motoristas activos podem concluir viagens.';
  end if;
  select t.* into v_trip from public.trips t where t.id = p_trip_id for update;
  if not found or v_trip.driver_id <> v_uid or v_trip.status <> 'em_andamento' then
    raise exception 'Apenas o motorista proprietário pode concluir uma viagem em andamento.';
  end if;

  perform public.cancel_pending_trip_requests(p_trip_id, 'A viagem foi concluída.');
  for v_passenger in
    select tp.passenger_id, tp.individual_fare_kz
    from public.trip_passengers tp
    where tp.trip_id = p_trip_id and tp.status = 'embarcado'
      and tp.boarded_at is not null
    for update
  loop
    insert into public.payments (trip_id, passenger_id, amount_kz, method, status)
    values (p_trip_id, v_passenger.passenger_id, v_passenger.individual_fare_kz, 'dinheiro', 'pendente')
    on conflict (trip_id, passenger_id) where not is_legacy_duplicate do nothing;
    insert into public.notifications (user_id, title, body, type)
    values (
      v_passenger.passenger_id, 'Viagem concluída',
      'A viagem terminou. O pagamento em dinheiro está pendente de confirmação.',
      'trip_completed'
    );
  end loop;

  update public.trips set status = 'concluida', updated_at = now()
  where id = p_trip_id returning * into v_trip;
  select coalesce(sum(p.amount_kz), 0)::bigint, count(*)::bigint
  into v_total, v_payment_count
  from public.payments p
  where p.trip_id = p_trip_id and not p.is_legacy_duplicate;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    v_uid, 'trip_completed', 'trips', p_trip_id::text,
    jsonb_build_object('payment_total_kz', v_total, 'payment_count', v_payment_count)
  );
  return v_trip;
end;
$$;
revoke all on function public.complete_trip(uuid) from public, anon;
grant execute on function public.complete_trip(uuid) to authenticated;

create or replace function public.cancel_trip(p_trip_id uuid, p_reason text)
returns public.trips
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
  v_trip public.trips;
  v_passenger record;
  v_has_accepted boolean;
  v_driver_cancel_threshold integer;
  v_count bigint;
begin
  if v_uid is null or p_trip_id is null
     or nullif(trim(coalesce(p_reason, '')), '') is null then
    raise exception 'Autenticação, viagem e motivo são obrigatórios.';
  end if;
  if not public.is_admin() then
    select p.* into v_profile from public.profiles p where p.id = v_uid for update;
    if not found or v_profile.role <> 'driver' or v_profile.account_status <> 'ativa' then
      raise exception 'Apenas motorista activo ou administrador pode cancelar viagens.';
    end if;
  end if;
  select t.* into v_trip from public.trips t where t.id = p_trip_id for update;
  if not found or (v_trip.driver_id <> v_uid and not public.is_admin()) then
    raise exception 'Apenas o motorista proprietário ou admin pode cancelar.';
  end if;
  if v_trip.status in ('concluida', 'cancelada') then
    raise exception 'A viagem já não pode ser cancelada.';
  end if;

  select exists (
    select 1 from public.trip_passengers tp
    where tp.trip_id = p_trip_id and tp.status in ('aceite', 'embarcado', 'no_show')
  ) into v_has_accepted;

  update public.trips set status = 'cancelada', updated_at = now()
  where id = p_trip_id returning * into v_trip;
  update public.trip_passengers
  set status = 'cancelada', cancelled_at = now()
  where trip_id = p_trip_id and status = 'aceite';
  perform public.cancel_pending_trip_requests(p_trip_id, trim(p_reason));

  insert into public.cancellation_records (trip_id, cancelled_by, reason, fee_kz)
  values (p_trip_id, v_uid, trim(p_reason), 0);

  for v_passenger in
    select distinct tp.passenger_id
    from public.trip_passengers tp
    where tp.trip_id = p_trip_id
  loop
    insert into public.notifications (user_id, title, body, type)
    values (v_passenger.passenger_id, 'Viagem cancelada', trim(p_reason), 'trip_cancelled');
  end loop;

  if v_has_accepted and v_trip.driver_id = v_uid then
    insert into public.mobility_incidents (user_id, trip_id, event_type)
    values (v_uid, p_trip_id, 'driver_cancel_after_accept');
    select (value_json #>> '{}')::integer into v_driver_cancel_threshold
    from public.app_settings where key = 'driver_cancel_review_threshold';
    if v_driver_cancel_threshold is not null then
      select count(*) into v_count
      from public.mobility_incidents i
      where i.user_id = v_uid and i.event_type = 'driver_cancel_after_accept';
      if v_count >= v_driver_cancel_threshold then
        update public.profiles
        set requires_admin_review = true,
            admin_review_reason = 'driver_cancel_threshold',
            review_flagged_at = now()
        where id = v_uid;
      end if;
    end if;
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    v_uid, 'trip_cancelled', 'trips', p_trip_id::text,
    jsonb_build_object('reason', trim(p_reason), 'fee_kz', 0, 'has_accepted_passengers', v_has_accepted)
  );
  return v_trip;
end;
$$;
revoke all on function public.cancel_trip(uuid, text) from public, anon;
grant execute on function public.cancel_trip(uuid, text) to authenticated;

create or replace function public.expire_stale_trips()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_trip record;
  v_expired integer := 0;
begin
  for v_trip in
    select t.id, t.driver_id
    from public.trips t
    where t.status in ('solicitada', 'aceite')
      and t.departure_at <= now()
    order by t.departure_at
    for update skip locked
  loop
    update public.trips set status = 'cancelada', updated_at = now()
    where id = v_trip.id;
    perform public.cancel_pending_trip_requests(v_trip.id, 'A partida da viagem expirou.');
    insert into public.notifications (user_id, title, body, type)
    values (
      v_trip.driver_id, 'Viagem expirada',
      'A viagem não foi iniciada antes do horário de partida.',
      'trip_expired'
    );
    insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    values (
      null, 'trip_expired', 'trips', v_trip.id::text,
      jsonb_build_object('departure_at', now())
    );
    v_expired := v_expired + 1;
  end loop;
  return v_expired;
end;
$$;
revoke all on function public.expire_stale_trips() from public, anon, authenticated;
grant execute on function public.expire_stale_trips() to service_role;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if not exists (select 1 from cron.job where jobname = 'kambago-expire-stale-trips') then
      perform cron.schedule(
        'kambago-expire-stale-trips',
        '*/5 * * * *',
        'select public.expire_stale_trips();'
      );
    end if;
  end if;
end;
$$;

drop function if exists public.discover_available_trips(text, text);
create function public.discover_available_trips(
  p_route_id uuid,
  p_departure_from timestamptz,
  p_departure_to timestamptz
)
returns table (
  trip_id uuid,
  route_id uuid,
  origin_name text,
  destination_name text,
  departure_at timestamptz,
  available_seats integer,
  total_estimated_kz integer,
  price_per_seat_kz integer,
  status public.trip_status,
  driver_name text,
  vehicle_brand text
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_price_step integer;
begin
  if v_uid is null or not exists (
    select 1 from public.profiles p
    where p.id = v_uid and p.role = 'passenger' and p.account_status = 'ativa'
      and p.email_verified
  ) then
    raise exception 'Apenas passageiros activos e verificados podem pesquisar viagens.';
  end if;
  if p_route_id is null or p_departure_from is null or p_departure_to is null
     or p_departure_to <= p_departure_from then
    raise exception 'Corredor e intervalo de partida válidos são obrigatórios.';
  end if;
  select greatest((s.value_json #>> '{}')::integer, 1)
  into v_price_step from public.app_settings s
  where s.key = 'price_rounding_step_kz';
  if v_price_step is null then
    raise exception 'Configuração de preço indisponível.';
  end if;

  return query
  select
    t.id,
    t.route_id,
    t.origin_name,
    t.destination_name,
    t.departure_at,
    t.available_seats,
    t.total_estimated_kz,
    floor((t.total_estimated_kz::numeric / t.published_seats / v_price_step))::integer * v_price_step,
    t.status,
    case
      when nullif(trim(p.full_name), '') is null then null
      when split_part(trim(p.full_name), ' ', 2) = '' then split_part(trim(p.full_name), ' ', 1)
      else split_part(trim(p.full_name), ' ', 1) || ' '
        || left(split_part(trim(p.full_name), ' ', 2), 1) || '.'
    end,
    v.brand
  from public.trips t
  join public.profiles p on p.id = t.driver_id
  join public.vehicles v on v.id = t.vehicle_id
  join public.routes r on r.id = t.route_id
  where t.route_id = p_route_id
    and r.is_active
    and t.status in ('solicitada', 'aceite')
    and t.available_seats > 0
    and t.departure_at > now()
    and t.departure_at >= p_departure_from
    and t.departure_at < p_departure_to
    and p.role = 'driver'
    and p.account_status = 'ativa'
    and v.is_verified
  order by t.departure_at;
end;
$$;
revoke all on function public.discover_available_trips(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.discover_available_trips(uuid, timestamptz, timestamptz) to authenticated;

create or replace function public.get_accepted_trip_vehicle(p_trip_id uuid)
returns table (
  vehicle_plate text,
  vehicle_brand text,
  vehicle_model text,
  driver_name text
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or not exists (
    select 1
    from public.trip_passengers tp
    join public.trips t on t.id = tp.trip_id
    where tp.trip_id = p_trip_id
      and tp.passenger_id = auth.uid()
      and tp.status in ('aceite', 'embarcado', 'no_show')
      and t.status <> 'cancelada'
  ) then
    raise exception 'Detalhes do veículo disponíveis apenas após aceitação.';
  end if;
  return query
  select v.plate, v.brand, v.model, p.full_name
  from public.trips t
  join public.vehicles v on v.id = t.vehicle_id
  join public.profiles p on p.id = t.driver_id
  where t.id = p_trip_id;
end;
$$;
revoke all on function public.get_accepted_trip_vehicle(uuid) from public, anon;
grant execute on function public.get_accepted_trip_vehicle(uuid) to authenticated;

grant select on public.routes to authenticated;
