-- Version 1 shared-trip pricing, capacity and payment integrity.
-- Migrations 001-017 are intentionally unchanged.

create table if not exists public.app_settings (
  key text primary key,
  value_json jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.app_settings enable row level security;
revoke all on public.app_settings from public, anon, authenticated;

insert into public.app_settings (key, value_json)
values
  ('price_rounding_step_kz', '50'::jsonb),
  ('max_pending_requests', '3'::jsonb),
  ('passenger_trip_occupancy_minutes', '120'::jsonb),
  ('no_show_review_threshold', '3'::jsonb),
  ('no_show_review_window_days', '30'::jsonb),
  ('driver_cancel_review_threshold', 'null'::jsonb)
on conflict (key) do nothing;

alter table public.trips
  add column if not exists published_seats integer not null default 0;

update public.trips t
set published_seats = t.available_seats + coalesce(
  (select sum(tp.seats) from public.trip_passengers tp where tp.trip_id = t.id),
  0
)
where t.published_seats = 0;

alter table public.trips
  add constraint trips_published_seats_check
  check (published_seats >= available_seats and published_seats >= 0)
  not valid;

alter table public.trips
  validate constraint trips_published_seats_check;

create or replace function public.initialize_published_trip_seats()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.published_seats = 0 and new.available_seats > 0 then
    new.published_seats := new.available_seats;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_initialize_published_trip_seats on public.trips;
create trigger trg_initialize_published_trip_seats
before insert on public.trips
for each row execute function public.initialize_published_trip_seats();
revoke all on function public.initialize_published_trip_seats() from public, anon, authenticated;

alter table public.trip_requests
  add column if not exists price_per_seat_kz integer not null default 0
    check (price_per_seat_kz >= 0);

alter table public.trip_passengers
  add column if not exists price_per_seat_kz integer not null default 0
    check (price_per_seat_kz >= 0);

-- Existing requests use the smallest server-derived published-seat quote so
-- accepting a legacy request cannot raise its price.
update public.trip_requests r
set price_per_seat_kz = greatest(
  0,
  floor(
    (
      t.total_estimated_kz::numeric
      / greatest(t.published_seats, 1)
      / greatest((s.value_json #>> '{}')::integer, 1)
    )
  )::integer * greatest((s.value_json #>> '{}')::integer, 1)
)
from public.trips t
cross join public.app_settings s
where r.trip_id = t.id
  and s.key = 'price_rounding_step_kz'
  and r.price_per_seat_kz = 0;

update public.trip_passengers tp
set price_per_seat_kz = floor(
  tp.individual_fare_kz::numeric / greatest(tp.seats, 1)
)::integer
where tp.price_per_seat_kz = 0
  and tp.individual_fare_kz > 0;

alter table public.trip_requests
  drop constraint if exists trip_requests_trip_id_passenger_id_key;

create unique index if not exists idx_trip_requests_one_active_per_passenger_trip
  on public.trip_requests (trip_id, passenger_id)
  where status in ('pendente', 'aceite');

alter table public.payments
  add column if not exists is_legacy_duplicate boolean not null default false;

with ranked_payments as (
  select
    id,
    row_number() over (
      partition by trip_id, passenger_id
      order by created_at, id
    ) as duplicate_rank
  from public.payments
)
update public.payments p
set is_legacy_duplicate = true
from ranked_payments ranked
where ranked.id = p.id
  and ranked.duplicate_rank > 1;

create unique index if not exists idx_payments_one_current_trip_passenger
  on public.payments (trip_id, passenger_id)
  where not is_legacy_duplicate;

do $$
declare
  v_invalid_status_count bigint;
begin
  select count(*) into v_invalid_status_count
  from public.payments
  where status not in ('pendente', 'pago', 'em_disputa', 'falhado', 'reembolsado');
  if v_invalid_status_count > 0 then
    raise exception
      'Migration 018 bloqueada: % pagamentos têm estado fora do conjunto permitido; reconciliar sem apagar histórico.',
      v_invalid_status_count;
  end if;
end;
$$;

alter table public.payments
  add constraint payments_status_check
  check (status in ('pendente', 'pago', 'em_disputa', 'falhado', 'reembolsado'))
  not valid;
alter table public.payments
  validate constraint payments_status_check;

-- Payment history must not be deleted with a profile or trip.
alter table public.payments
  drop constraint if exists payments_trip_id_fkey,
  drop constraint if exists payments_passenger_id_fkey;

alter table public.payments
  add constraint payments_trip_id_fkey
    foreign key (trip_id) references public.trips(id) on delete restrict not valid,
  add constraint payments_passenger_id_fkey
    foreign key (passenger_id) references public.profiles(id) on delete restrict not valid;

alter table public.payments
  validate constraint payments_trip_id_fkey;
alter table public.payments
  validate constraint payments_passenger_id_fkey;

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
  v_price_per_seat integer;
begin
  if v_uid is null then
    raise exception 'Autenticação obrigatória.';
  end if;
  if p_trip_id is null or p_seats_requested is null
     or p_seats_requested not between 1 and 20 then
    raise exception 'Número de lugares inválido.';
  end if;
  if nullif(trim(coalesce(p_destination_name, '')), '') is null then
    raise exception 'Destino obrigatório.';
  end if;

  select p.* into v_profile
  from public.profiles p
  where p.id = v_uid
  for update;
  if not found or v_profile.role <> 'passenger'
     or v_profile.account_status <> 'ativa' or not v_profile.email_verified then
    raise exception 'Apenas passageiros activos e verificados podem solicitar viagens.';
  end if;

  select greatest((s.value_json #>> '{}')::integer, 1)
    into v_price_step
  from public.app_settings s
  where s.key = 'price_rounding_step_kz';
  select greatest((s.value_json #>> '{}')::integer, 0)
    into v_max_pending
  from public.app_settings s
  where s.key = 'max_pending_requests';
  if v_price_step is null or v_max_pending is null then
    raise exception 'Configuração de preço ou limite de pedidos indisponível.';
  end if;

  select count(*) into v_pending_count
  from public.trip_requests r
  where r.passenger_id = v_uid
    and r.status = 'pendente';
  if v_pending_count >= v_max_pending then
    raise exception 'Atingiu o limite de pedidos pendentes.';
  end if;

  select t.* into v_trip
  from public.trips t
  where t.id = p_trip_id
  for update;
  if not found or v_trip.status not in ('solicitada', 'aceite')
     or v_trip.available_seats <= 0 then
    raise exception 'A viagem já não está aberta.';
  end if;
  if p_seats_requested > v_trip.available_seats then
    raise exception 'Não existem lugares suficientes.';
  end if;
  if public.normalize_place_name(p_destination_name)
     <> public.normalize_place_name(v_trip.destination_name) then
    raise exception 'O destino deve corresponder ao corredor completo da viagem.';
  end if;

  select p.* into v_driver
  from public.profiles p
  where p.id = v_trip.driver_id;
  if not found then
    raise exception 'Motorista da viagem não encontrado.';
  end if;
  select v.* into v_vehicle
  from public.vehicles v
  where v.id = v_trip.vehicle_id;
  if not found or v_driver.role <> 'driver'
     or v_driver.account_status <> 'ativa'
     or v_vehicle.driver_id <> v_trip.driver_id
     or not v_vehicle.is_verified then
    raise exception 'Motorista ou veículo indisponível.';
  end if;

  if exists (
    select 1
    from public.trip_requests r
    where r.trip_id = p_trip_id
      and r.passenger_id = v_uid
      and r.status in ('pendente', 'aceite')
  ) then
    raise exception 'Já existe um pedido activo para esta viagem.';
  end if;

  v_price_per_seat := floor(
    (v_trip.total_estimated_kz::numeric / v_trip.published_seats / v_price_step)
  )::integer * v_price_step;

  insert into public.trip_requests (
    trip_id, passenger_id, status, seats_requested, origin_name,
    destination_name, estimated_fare_kz, price_per_seat_kz
  ) values (
    p_trip_id, v_uid, 'pendente', p_seats_requested,
    v_trip.origin_name, v_trip.destination_name,
    v_price_per_seat * p_seats_requested, v_price_per_seat
  )
  returning * into v_request;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    v_uid, 'trip_request_created', 'trip_requests', v_request.id::text,
    jsonb_build_object(
      'trip_id', p_trip_id,
      'seats_requested', p_seats_requested,
      'price_per_seat_kz', v_price_per_seat
    )
  );
  insert into public.notifications (user_id, title, body, type)
  values (
    v_trip.driver_id,
    'Novo pedido de viagem',
    'Um passageiro solicitou ' || p_seats_requested::text || ' lugar(es).',
    'trip_request_created'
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
  v_fare integer;
begin
  if v_uid is null or p_request_id is null then
    raise exception 'Autenticação e pedido válidos são obrigatórios.';
  end if;

  select r.* into v_request
  from public.trip_requests r
  where r.id = p_request_id
  for update;
  if not found or v_request.status <> 'pendente' then
    raise exception 'Pedido inexistente ou já processado.';
  end if;

  select t.* into v_trip
  from public.trips t
  where t.id = v_request.trip_id
  for update;
  if not found or v_trip.driver_id <> v_uid then
    raise exception 'Apenas o motorista proprietário pode aceitar este pedido.';
  end if;
  if v_trip.status not in ('solicitada', 'aceite')
     or v_trip.available_seats < v_request.seats_requested then
    raise exception 'Viagem indisponível ou sem lugares suficientes.';
  end if;

  select p.* into v_driver from public.profiles p where p.id = v_uid;
  if not found then
    raise exception 'Motorista não encontrado.';
  end if;
  select p.* into v_passenger
  from public.profiles p
  where p.id = v_request.passenger_id
  for update;
  select v.* into v_vehicle from public.vehicles v where v.id = v_trip.vehicle_id;
  if v_driver.role <> 'driver' or v_driver.account_status <> 'ativa'
     or v_passenger.role <> 'passenger'
     or v_passenger.account_status <> 'ativa'
     or not v_passenger.email_verified
     or v_vehicle.driver_id <> v_uid or not v_vehicle.is_verified then
    raise exception 'Motorista, passageiro ou veículo indisponível.';
  end if;

  v_fare := v_request.price_per_seat_kz * v_request.seats_requested;
  update public.trip_requests
  set status = 'aceite'
  where id = p_request_id
  returning * into v_request;

  insert into public.trip_passengers (
    trip_id, passenger_id, seats, individual_fare_kz, price_per_seat_kz
  ) values (
    v_request.trip_id, v_request.passenger_id, v_request.seats_requested,
    v_fare, v_request.price_per_seat_kz
  )
  on conflict (trip_id, passenger_id) do update
  set seats = public.trip_passengers.seats + excluded.seats,
      individual_fare_kz = public.trip_passengers.individual_fare_kz + excluded.individual_fare_kz,
      price_per_seat_kz = excluded.price_per_seat_kz;

  update public.trips
  set available_seats = available_seats - v_request.seats_requested,
      status = 'aceite',
      updated_at = now()
  where id = v_request.trip_id;

  insert into public.notifications (user_id, title, body, type)
  values (
    v_request.passenger_id,
    'Pedido aceite',
    'O motorista aceitou o seu pedido. Preço por lugar: '
      || v_request.price_per_seat_kz::text || ' Kz.',
    'trip_request_accepted'
  );
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    v_uid, 'trip_request_accepted', 'trip_requests', v_request.id::text,
    jsonb_build_object(
      'trip_id', v_request.trip_id,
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

create or replace function public.complete_trip(p_trip_id uuid)
returns public.trips
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_trip public.trips;
  v_driver public.profiles;
  v_passenger record;
  v_paid_total bigint := 0;
  v_payment_count bigint := 0;
begin
  if v_uid is null or p_trip_id is null then
    raise exception 'Autenticação e viagem válidas são obrigatórias.';
  end if;

  select p.* into v_driver from public.profiles p where p.id = v_uid for update;
  if not found or v_driver.role <> 'driver' or v_driver.account_status <> 'ativa' then
    raise exception 'Apenas um motorista activo pode concluir viagens.';
  end if;

  select t.* into v_trip
  from public.trips t
  where t.id = p_trip_id
  for update;
  if not found or v_trip.driver_id <> v_uid then
    raise exception 'Apenas o motorista proprietário pode concluir a viagem.';
  end if;
  if v_trip.status <> 'em_andamento' then
    raise exception 'Transição inválida: a viagem deve estar em andamento.';
  end if;

  for v_passenger in
    select tp.passenger_id, tp.individual_fare_kz
    from public.trip_passengers tp
    where tp.trip_id = p_trip_id
      and tp.boarded_at is not null
    for update
  loop
    insert into public.payments (
      trip_id, passenger_id, amount_kz, method, status
    ) values (
      p_trip_id, v_passenger.passenger_id, v_passenger.individual_fare_kz,
      'dinheiro', 'pendente'
    )
    on conflict (trip_id, passenger_id) where not is_legacy_duplicate do nothing;
  end loop;

  update public.trips
  set status = 'concluida', updated_at = now()
  where id = p_trip_id
  returning * into v_trip;

  select coalesce(sum(p.amount_kz), 0)::bigint, count(*)::bigint
  into v_paid_total, v_payment_count
  from public.payments p
  where p.trip_id = p_trip_id
    and not p.is_legacy_duplicate;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    v_uid, 'trip_completed', 'trips', p_trip_id::text,
    jsonb_build_object(
      'payment_total_kz', v_paid_total,
      'payment_count', v_payment_count
    )
  );
  return v_trip;
end;
$$;

revoke all on function public.complete_trip(uuid) from public, anon;
grant execute on function public.complete_trip(uuid) to authenticated;

create or replace function public.mark_payment_paid(p_payment_id uuid)
returns public.payments
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_payment public.payments;
  v_trip public.trips;
  v_driver public.profiles;
begin
  if v_uid is null or p_payment_id is null then
    raise exception 'Autenticação e pagamento válidos são obrigatórios.';
  end if;

  select p.* into v_driver from public.profiles p where p.id = v_uid for update;
  if not found or v_driver.role <> 'driver' or v_driver.account_status <> 'ativa' then
    raise exception 'Apenas um motorista activo pode confirmar pagamentos.';
  end if;

  select p.* into v_payment
  from public.payments p
  where p.id = p_payment_id and not p.is_legacy_duplicate
  for update;
  if not found then
    raise exception 'Pagamento não encontrado.';
  end if;
  select t.* into v_trip from public.trips t where t.id = v_payment.trip_id;
  if not found or v_trip.driver_id <> v_uid then
    raise exception 'Apenas o motorista da viagem pode confirmar o pagamento.';
  end if;
  if v_trip.status <> 'concluida' then
    raise exception 'A viagem deve estar concluída antes de confirmar o pagamento.';
  end if;
  if v_payment.method <> 'dinheiro' or v_payment.status <> 'pendente' then
    raise exception 'Só pagamentos pendentes em dinheiro podem ser confirmados.';
  end if;

  update public.payments
  set status = 'pago'
  where id = p_payment_id
  returning * into v_payment;

  insert into public.notifications (user_id, title, body, type)
  values (
    v_payment.passenger_id, 'Pagamento confirmado',
    'O motorista confirmou o pagamento em dinheiro.',
    'payment_confirmed'
  );
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    v_uid, 'payment_marked_paid', 'payments', p_payment_id::text,
    jsonb_build_object('trip_id', v_payment.trip_id, 'amount_kz', v_payment.amount_kz)
  );
  return v_payment;
end;
$$;

revoke all on function public.mark_payment_paid(uuid) from public, anon;
grant execute on function public.mark_payment_paid(uuid) to authenticated;

drop function if exists public.fetch_driver_earnings();
create function public.fetch_driver_earnings()
returns table (
  total_kz bigint,
  payments_count bigint,
  pending_count bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_role public.user_role;
  v_status public.account_status;
begin
  if v_uid is null then
    raise exception 'Autenticação obrigatória.';
  end if;

  select p.role, p.account_status into v_role, v_status
  from public.profiles p where p.id = v_uid;
  if not found or v_status <> 'ativa'
     or v_role not in ('driver', 'admin') then
    raise exception 'Apenas motoristas activos e administradores podem consultar ganhos.';
  end if;

  return query
  select
    coalesce(sum(p.amount_kz) filter (where p.status = 'pago'), 0)::bigint,
    count(*) filter (where p.status = 'pago')::bigint,
    count(*) filter (where p.status = 'pendente')::bigint
  from public.payments p
  join public.trips t on t.id = p.trip_id
  where (v_role = 'admin' or t.driver_id = v_uid)
    and not p.is_legacy_duplicate;
end;
$$;

revoke all on function public.fetch_driver_earnings() from public, anon;
grant execute on function public.fetch_driver_earnings() to authenticated;
