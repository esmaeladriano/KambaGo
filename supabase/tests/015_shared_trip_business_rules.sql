-- Behaviour tests for migration 018. Run only against Supabase local.
begin;
select plan(16);

do $$
declare
  v_driver uuid := 'a0180000-0000-4000-8000-000000000001';
  v_passenger_a uuid := 'a0180000-0000-4000-8000-000000000002';
  v_passenger_b uuid := 'a0180000-0000-4000-8000-000000000003';
  v_passenger_c uuid := 'a0180000-0000-4000-8000-000000000004';
  v_passenger_d uuid := 'a0180000-0000-4000-8000-000000000005';
  v_vehicle uuid := 'a0180000-0000-4000-8000-000000000010';
  v_trip uuid := 'a0180000-0000-4000-8000-000000000020';
begin
  insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
  values
    (v_driver, 'driver-018@kambago.ao', now(), '{"role":"driver","full_name":"Motorista 018"}'::jsonb),
    (v_passenger_a, 'passenger-a-018@kambago.ao', now(), '{"role":"passenger","full_name":"Passageiro A"}'::jsonb),
    (v_passenger_b, 'passenger-b-018@kambago.ao', now(), '{"role":"passenger","full_name":"Passageiro B"}'::jsonb),
    (v_passenger_c, 'passenger-c-018@kambago.ao', now(), '{"role":"passenger","full_name":"Passageiro C"}'::jsonb),
    (v_passenger_d, 'passenger-d-018@kambago.ao', now(), '{"role":"passenger","full_name":"Passageiro D"}'::jsonb)
  on conflict (id) do nothing;

  insert into public.profiles (
    id, full_name, phone, email, role, account_status, email_verified
  ) values
    (v_driver, 'Motorista 018', '+244923018001', 'driver-018@kambago.ao', 'driver', 'ativa', true),
    (v_passenger_a, 'Passageiro A', '+244923018002', 'passenger-a-018@kambago.ao', 'passenger', 'ativa', true),
    (v_passenger_b, 'Passageiro B', '+244923018003', 'passenger-b-018@kambago.ao', 'passenger', 'ativa', true),
    (v_passenger_c, 'Passageiro C', '+244923018004', 'passenger-c-018@kambago.ao', 'passenger', 'ativa', true),
    (v_passenger_d, 'Passageiro D', '+244923018005', 'passenger-d-018@kambago.ao', 'passenger', 'ativa', true)
  on conflict (id) do update
  set role = excluded.role,
      account_status = excluded.account_status,
      email_verified = excluded.email_verified;

  insert into public.vehicles (id, driver_id, plate, brand, legal_capacity, is_verified)
  values (v_vehicle, v_driver, 'LD-018-01', 'Teste', 4, true)
  on conflict (id) do nothing;

  insert into public.trips (
    id, driver_id, vehicle_id, status, origin_name, destination_name,
    total_estimated_kz, available_seats, departure_at
  ) values (
    v_trip, v_driver, v_vehicle, 'solicitada', 'Zango', 'Mutamba',
    3000, 4, now() + interval '1 day'
  )
  on conflict (id) do nothing;
end;
$$;

select set_config('request.jwt.claim.sub', 'a0180000-0000-4000-8000-000000000002', true);
set local role authenticated;
select public.request_shared_trip(
  'a0180000-0000-4000-8000-000000000020', 'Mutamba', 2
);
reset role;

select is(
  (select price_per_seat_kz from public.trip_requests
   where trip_id = 'a0180000-0000-4000-8000-000000000020'
     and passenger_id = 'a0180000-0000-4000-8000-000000000002'),
  750,
  'Servidor guarda preço de 750 Kz por lugar para pedido de 2 lugares'
);
select is(
  (select estimated_fare_kz from public.trip_requests
   where trip_id = 'a0180000-0000-4000-8000-000000000020'
     and passenger_id = 'a0180000-0000-4000-8000-000000000002'),
  1500,
  'Total do pedido é preço por lugar multiplicado por dois'
);

select set_config('request.jwt.claim.sub', 'a0180000-0000-4000-8000-000000000001', true);
set local role authenticated;
select public.accept_trip_request((
  select id from public.trip_requests
  where trip_id = 'a0180000-0000-4000-8000-000000000020'
    and passenger_id = 'a0180000-0000-4000-8000-000000000002'
));
reset role;
select is(
  (select status::text from public.trips where id = 'a0180000-0000-4000-8000-000000000020'),
  'aceite',
  'Primeiro aceite muda a viagem para aceite sem fechar novas reservas'
);
select is(
  (select individual_fare_kz from public.trip_passengers
   where trip_id = 'a0180000-0000-4000-8000-000000000020'
     and passenger_id = 'a0180000-0000-4000-8000-000000000002'),
  1500,
  'Reserva de dois lugares guarda o valor total de 1.500 Kz'
);

select set_config('request.jwt.claim.sub', 'a0180000-0000-4000-8000-000000000003', true);
set local role authenticated;
select public.request_shared_trip(
  'a0180000-0000-4000-8000-000000000020', 'Mutamba', 1
);
reset role;
select set_config('request.jwt.claim.sub', 'a0180000-0000-4000-8000-000000000001', true);
set local role authenticated;
select public.accept_trip_request((
  select id from public.trip_requests
  where trip_id = 'a0180000-0000-4000-8000-000000000020'
    and passenger_id = 'a0180000-0000-4000-8000-000000000003'
));
reset role;

select set_config('request.jwt.claim.sub', 'a0180000-0000-4000-8000-000000000004', true);
set local role authenticated;
select public.request_shared_trip(
  'a0180000-0000-4000-8000-000000000020', 'Mutamba', 1
);
reset role;
select set_config('request.jwt.claim.sub', 'a0180000-0000-4000-8000-000000000001', true);
set local role authenticated;
select public.accept_trip_request((
  select id from public.trip_requests
  where trip_id = 'a0180000-0000-4000-8000-000000000020'
    and passenger_id = 'a0180000-0000-4000-8000-000000000004'
));
reset role;

select is(
  (select available_seats from public.trips where id = 'a0180000-0000-4000-8000-000000000020'),
  0,
  'Aceites para A (2 lugares), B e C deixam zero lugares'
);
select is(
  (select sum(individual_fare_kz) from public.trip_passengers
   where trip_id = 'a0180000-0000-4000-8000-000000000020'),
  3000::bigint,
  'A soma das tarifas guardadas é igual ao total da viagem'
);
select is(
  (select individual_fare_kz from public.trip_passengers
   where trip_id = 'a0180000-0000-4000-8000-000000000020'
     and passenger_id = 'a0180000-0000-4000-8000-000000000003'),
  750,
  'Passageiro B paga 750 Kz por um lugar'
);
select is(
  (select individual_fare_kz from public.trip_passengers
   where trip_id = 'a0180000-0000-4000-8000-000000000020'
     and passenger_id = 'a0180000-0000-4000-8000-000000000004'),
  750,
  'Passageiro C paga 750 Kz por um lugar'
);

select set_config('request.jwt.claim.sub', 'a0180000-0000-4000-8000-000000000005', true);
set local role authenticated;
select throws_ok(
  $$select public.request_shared_trip('a0180000-0000-4000-8000-000000000020', 'Mutamba', 1)$$,
  'P0001',
  'A viagem já não está aberta.',
  'Novo pedido é recusado quando não há lugares'
);
reset role;

update public.trips
set status = 'em_andamento'
where id = 'a0180000-0000-4000-8000-000000000020';
update public.trip_passengers
set status = 'embarcado',
    boarded_at = now()
where trip_id = 'a0180000-0000-4000-8000-000000000020'
  and passenger_id in (
    'a0180000-0000-4000-8000-000000000002',
    'a0180000-0000-4000-8000-000000000003'
  );

select set_config('request.jwt.claim.sub', 'a0180000-0000-4000-8000-000000000001', true);
set local role authenticated;
select public.complete_trip('a0180000-0000-4000-8000-000000000020');
reset role;
select is(
  (select count(*) from public.payments
   where trip_id = 'a0180000-0000-4000-8000-000000000020'
     and not is_legacy_duplicate),
  2::bigint,
  'Só passageiros embarcados recebem pagamento'
);
select is(
  (select sum(amount_kz) from public.payments
   where trip_id = 'a0180000-0000-4000-8000-000000000020'
     and not is_legacy_duplicate),
  2250::bigint,
  'Pagamentos reflectem 1.500 Kz e 750 Kz, sem cobrar passageiro ausente'
);
select ok(
  not exists (
    select 1 from public.payments
    where trip_id = 'a0180000-0000-4000-8000-000000000020'
      and passenger_id = 'a0180000-0000-4000-8000-000000000004'
      and not is_legacy_duplicate
  ),
  'Passageiro não embarcado não recebe pagamento'
);

select set_config('request.jwt.claim.sub', 'a0180000-0000-4000-8000-000000000001', true);
set local role authenticated;
select public.mark_payment_paid((
  select id from public.payments
  where trip_id = 'a0180000-0000-4000-8000-000000000020'
    and passenger_id = 'a0180000-0000-4000-8000-000000000002'
    and not is_legacy_duplicate
));
reset role;
select is(
  (select total_kz from public.fetch_driver_earnings()),
  1500::bigint,
  'Ganhos devolvem bigint e somam apenas pagamento confirmado'
);
select is(
  (select pending_count from public.fetch_driver_earnings()),
  1::bigint,
  'Ganhos devolvem bigint para pagamentos pendentes'
);
select ok(
  exists (
    select 1 from pg_indexes
    where schemaname = 'public'
      and indexname = 'idx_payments_one_current_trip_passenger'
  ),
  'Índice impede novos pagamentos correntes duplicados sem apagar legado'
);

insert into public.trips (
  id, driver_id, vehicle_id, status, origin_name, destination_name,
  total_estimated_kz, available_seats, departure_at
) values (
  'a0180000-0000-4000-8000-000000000021',
  'a0180000-0000-4000-8000-000000000001',
  'a0180000-0000-4000-8000-000000000010',
  'solicitada', 'Zango', 'Mutamba', 3100, 4, now() + interval '1 day'
);
update public.app_settings set value_json = '100'::jsonb
where key = 'price_rounding_step_kz';
select set_config('request.jwt.claim.sub', 'a0180000-0000-4000-8000-000000000005', true);
set local role authenticated;
select public.request_shared_trip(
  'a0180000-0000-4000-8000-000000000021', 'Mutamba', 1
);
reset role;
select is(
  (select price_per_seat_kz from public.trip_requests
   where trip_id = 'a0180000-0000-4000-8000-000000000021'
     and passenger_id = 'a0180000-0000-4000-8000-000000000005'),
  700,
  'Passo configurado de 100 Kz arredonda 775 Kz para baixo a 700 Kz'
);

select * from finish();
rollback;
