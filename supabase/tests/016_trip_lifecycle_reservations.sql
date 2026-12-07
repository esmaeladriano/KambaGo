-- Behaviour tests for migration 019. Run only against Supabase local.
begin;
select plan(11);

do $$
declare
  v_admin uuid := 'a0190000-0000-4000-8000-000000000001';
  v_driver_a uuid := 'a0190000-0000-4000-8000-000000000002';
  v_driver_b uuid := 'a0190000-0000-4000-8000-000000000003';
  v_passenger_a uuid := 'a0190000-0000-4000-8000-000000000004';
  v_passenger_b uuid := 'a0190000-0000-4000-8000-000000000005';
  v_passenger_c uuid := 'a0190000-0000-4000-8000-000000000006';
  v_vehicle_a uuid := 'a0190000-0000-4000-8000-000000000010';
  v_vehicle_b uuid := 'a0190000-0000-4000-8000-000000000011';
  v_route uuid := 'a0190000-0000-4000-8000-000000000020';
begin
  insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
  values
    (v_admin, 'admin-019@kambago.ao', now(), '{"role":"admin","full_name":"Admin 019"}'::jsonb),
    (v_driver_a, 'driver-a-019@kambago.ao', now(), '{"role":"driver","full_name":"Motorista A"}'::jsonb),
    (v_driver_b, 'driver-b-019@kambago.ao', now(), '{"role":"driver","full_name":"Motorista B"}'::jsonb),
    (v_passenger_a, 'passenger-a-019@kambago.ao', now(), '{"role":"passenger","full_name":"Passageiro A"}'::jsonb),
    (v_passenger_b, 'passenger-b-019@kambago.ao', now(), '{"role":"passenger","full_name":"Passageiro B"}'::jsonb),
    (v_passenger_c, 'passenger-c-019@kambago.ao', now(), '{"role":"passenger","full_name":"Passageiro C"}'::jsonb)
  on conflict (id) do nothing;

  insert into public.profiles (
    id, full_name, phone, email, role, account_status, email_verified
  ) values
    (v_admin, 'Admin 019', '+244923019001', 'admin-019@kambago.ao', 'admin', 'ativa', true),
    (v_driver_a, 'Motorista A', '+244923019002', 'driver-a-019@kambago.ao', 'driver', 'ativa', true),
    (v_driver_b, 'Motorista B', '+244923019003', 'driver-b-019@kambago.ao', 'driver', 'ativa', true),
    (v_passenger_a, 'Passageiro A', '+244923019004', 'passenger-a-019@kambago.ao', 'passenger', 'ativa', true),
    (v_passenger_b, 'Passageiro B', '+244923019005', 'passenger-b-019@kambago.ao', 'passenger', 'ativa', true),
    (v_passenger_c, 'Passageiro C', '+244923019006', 'passenger-c-019@kambago.ao', 'passenger', 'ativa', true)
  on conflict (id) do update
  set role = excluded.role,
      account_status = excluded.account_status,
      email_verified = excluded.email_verified;

  insert into public.vehicles (id, driver_id, plate, brand, legal_capacity, is_verified)
  values
    (v_vehicle_a, v_driver_a, 'LD-019-01', 'Teste A', 4, true),
    (v_vehicle_b, v_driver_b, 'LD-019-02', 'Teste B', 4, true)
  on conflict (id) do nothing;

  insert into public.routes (
    id, code, origin_name, destination_name, origin_lat, origin_lng,
    destination_lat, destination_lng, is_active
  ) values (
    v_route, 'teste-019', 'Zango', 'Mutamba',
    -8.9936, 13.3688, -8.8147, 13.2302, true
  )
  on conflict (id) do nothing;
end;
$$;

select set_config('request.jwt.claim.sub', 'a0190000-0000-4000-8000-000000000001', true);
set local role authenticated;
select public.create_fare_rule_version(
  'a0190000-0000-4000-8000-000000000020',
  500,
  10000,
  now() + interval '1 minute'
);
reset role;

select set_config('request.jwt.claim.sub', 'a0190000-0000-4000-8000-000000000002', true);
set local role authenticated;
select public.create_trip(
  'a0190000-0000-4000-8000-000000000020',
  now() + interval '3 days',
  3000,
  4
);
reset role;

select set_config('request.jwt.claim.sub', 'a0190000-0000-4000-8000-000000000003', true);
set local role authenticated;
select public.create_trip(
  'a0190000-0000-4000-8000-000000000020',
  now() + interval '3 days 1 hour',
  3000,
  4
);
reset role;

select is(
  (select route_id from public.trips where driver_id = 'a0190000-0000-4000-8000-000000000002'),
  'a0190000-0000-4000-8000-000000000020'::uuid,
  'Criação associa a viagem ao corredor aprovado'
);
select is(
  (select published_seats from public.trips where driver_id = 'a0190000-0000-4000-8000-000000000002'),
  4,
  'Criação conserva os lugares publicados'
);

select set_config('request.jwt.claim.sub', 'a0190000-0000-4000-8000-000000000004', true);
set local role authenticated;
select public.request_shared_trip(
  (select trip_id
   from public.discover_available_trips(
     'a0190000-0000-4000-8000-000000000020',
     now(),
     now() + interval '5 days'
   )
   where departure_at < now() + interval '3 days 30 minutes'),
  'Mutamba',
  2
);
reset role;
select set_config('request.jwt.claim.sub', 'a0190000-0000-4000-8000-000000000002', true);
set local role authenticated;
select public.accept_trip_request((
  select id from public.trip_requests
  where passenger_id = 'a0190000-0000-4000-8000-000000000004'
));
reset role;
select is(
  (select individual_fare_kz from public.trip_passengers
   where passenger_id = 'a0190000-0000-4000-8000-000000000004'),
  1500,
  'Aceitação grava o preço imutável para dois lugares'
);

select set_config('request.jwt.claim.sub', 'a0190000-0000-4000-8000-000000000004', true);
set local role authenticated;
select public.cancel_accepted_request((
  select id from public.trip_requests
  where passenger_id = 'a0190000-0000-4000-8000-000000000004'
));
reset role;
select is(
  (select available_seats from public.trips where driver_id = 'a0190000-0000-4000-8000-000000000002'),
  4,
  'Cancelar reserva aceite liberta lugares'
);
select is(
  (select status::text from public.trips where driver_id = 'a0190000-0000-4000-8000-000000000002'),
  'solicitada',
  'Sem reservas aceites, a viagem volta a solicitada'
);

select set_config('request.jwt.claim.sub', 'a0190000-0000-4000-8000-000000000004', true);
set local role authenticated;
select public.request_shared_trip(
  (select trip_id
   from public.discover_available_trips(
     'a0190000-0000-4000-8000-000000000020',
     now(),
     now() + interval '5 days'
   )
   where departure_at < now() + interval '3 days 30 minutes'),
  'Mutamba',
  1
);
reset role;
select set_config('request.jwt.claim.sub', 'a0190000-0000-4000-8000-000000000002', true);
set local role authenticated;
select public.accept_trip_request((
  select id from public.trip_requests
  where passenger_id = 'a0190000-0000-4000-8000-000000000004'
    and status = 'pendente'
));
reset role;
select set_config('request.jwt.claim.sub', 'a0190000-0000-4000-8000-000000000005', true);
set local role authenticated;
select public.request_shared_trip(
  (select trip_id
   from public.discover_available_trips(
     'a0190000-0000-4000-8000-000000000020',
     now(),
     now() + interval '5 days'
   )
   where departure_at < now() + interval '3 days 30 minutes'),
  'Mutamba',
  1
);
reset role;
select set_config('request.jwt.claim.sub', 'a0190000-0000-4000-8000-000000000002', true);
set local role authenticated;
select public.accept_trip_request((
  select id from public.trip_requests
  where passenger_id = 'a0190000-0000-4000-8000-000000000005'
));
reset role;

select set_config('request.jwt.claim.sub', 'a0190000-0000-4000-8000-000000000006', true);
set local role authenticated;
select public.request_shared_trip(
  (select trip_id
   from public.discover_available_trips(
     'a0190000-0000-4000-8000-000000000020',
     now(),
     now() + interval '5 days'
   )
   where departure_at < now() + interval '3 days 30 minutes'),
  'Mutamba',
  1
);
reset role;

select set_config('request.jwt.claim.sub', 'a0190000-0000-4000-8000-000000000004', true);
set local role authenticated;
select throws_ok(
  $$select public.request_shared_trip(
    (select trip_id
     from public.discover_available_trips(
       'a0190000-0000-4000-8000-000000000020',
       now(),
       now() + interval '5 days'
     )
     where departure_at > now() + interval '3 days 30 minutes'),
    'Mutamba',
    1
  )$$,
  'P0001',
  'Já tem uma reserva aceite numa janela de viagem sobreposta.',
  'Pedido sobreposto é recusado pela configuração do servidor'
);
reset role;

select set_config('request.jwt.claim.sub', 'a0190000-0000-4000-8000-000000000002', true);
set local role authenticated;
select public.set_trip_en_route((
  select id from public.trips where driver_id = 'a0190000-0000-4000-8000-000000000002'
));
reset role;
select is(
  (select status::text from public.trip_requests
   where passenger_id = 'a0190000-0000-4000-8000-000000000006'),
  'cancelada',
  'Fechar entradas cancela os pedidos pendentes'
);

select set_config('request.jwt.claim.sub', 'a0190000-0000-4000-8000-000000000002', true);
set local role authenticated;
select public.open_boarding((
  select id from public.trips where driver_id = 'a0190000-0000-4000-8000-000000000002'
));
select public.mark_boarded(
  (select id from public.trips where driver_id = 'a0190000-0000-4000-8000-000000000002'),
  'a0190000-0000-4000-8000-000000000004'
);
select public.mark_no_show(
  (select id from public.trips where driver_id = 'a0190000-0000-4000-8000-000000000002'),
  'a0190000-0000-4000-8000-000000000005'
);
reset role;
select is(
  (select status::text from public.trip_passengers
   where passenger_id = 'a0190000-0000-4000-8000-000000000005'),
  'no_show',
  'Ausência é registada sem embarque'
);

select set_config('request.jwt.claim.sub', 'a0190000-0000-4000-8000-000000000002', true);
set local role authenticated;
select public.start_trip((
  select id from public.trips where driver_id = 'a0190000-0000-4000-8000-000000000002'
));
select public.complete_trip((
  select id from public.trips where driver_id = 'a0190000-0000-4000-8000-000000000002'
));
reset role;
select is(
  (select count(*) from public.payments
   where trip_id = (select id from public.trips where driver_id = 'a0190000-0000-4000-8000-000000000002')
     and not is_legacy_duplicate),
  1::bigint,
  'Só passageiro embarcado recebe pagamento'
);
select is(
  (select amount_kz from public.payments
   where passenger_id = 'a0190000-0000-4000-8000-000000000004'
     and not is_legacy_duplicate),
  750,
  'Pagamento usa a tarifa imutável do lugar embarcado'
);
select ok(
  not exists (
    select 1 from public.payments
    where passenger_id = 'a0190000-0000-4000-8000-000000000005'
      and not is_legacy_duplicate
  ),
  'Passageiro ausente não é cobrado'
);

select * from finish();
rollback;
