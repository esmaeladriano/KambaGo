-- Behaviour tests for migration 021. Run only against Supabase local.
begin;
select plan(30);

do $$
declare
  v_admin uuid := 'a0210000-0000-4000-8000-000000000001';
  v_driver uuid := 'a0210000-0000-4000-8000-000000000002';
  v_suspended_driver uuid := 'a0210000-0000-4000-8000-000000000003';
  v_vehicle_driver uuid := 'a0210000-0000-4000-8000-000000000004';
  v_rejected_driver uuid := 'a0210000-0000-4000-8000-000000000005';
  v_passenger_a uuid := 'a0210000-0000-4000-8000-000000000006';
  v_passenger_b uuid := 'a0210000-0000-4000-8000-000000000007';
  v_passenger_history uuid := 'a0210000-0000-4000-8000-000000000008';
  v_passenger_delete uuid := 'a0210000-0000-4000-8000-000000000009';
  v_vehicle uuid := 'a0210000-0000-4000-8000-000000000010';
  v_trip uuid := 'a0210000-0000-4000-8000-000000000020';
begin
  insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
  values
    (v_admin, 'admin-021@kambago.ao', now(), '{"role":"admin","full_name":"Admin 021"}'::jsonb),
    (v_driver, 'driver-021@kambago.ao', now(), '{"role":"driver","full_name":"Motorista 021"}'::jsonb),
    (v_suspended_driver, 'suspended-021@kambago.ao', now(), '{"role":"driver","full_name":"Motorista suspenso"}'::jsonb),
    (v_vehicle_driver, 'vehicle-driver-021@kambago.ao', now(), '{"role":"driver","full_name":"Motorista veículo"}'::jsonb),
    (v_rejected_driver, 'rejected-021@kambago.ao', now(), '{"role":"driver","full_name":"Motorista rejeitado"}'::jsonb),
    (v_passenger_a, 'passenger-a-021@kambago.ao', now(),
      '{"role":"passenger","full_name":"Passageiro A","accepted_legal_terms":true,"consent_terms_at":"2000-01-01T00:00:00Z","consent_privacy_at":"2000-01-01T00:00:00Z"}'::jsonb),
    (v_passenger_b, 'passenger-b-021@kambago.ao', now(), '{"role":"passenger","full_name":"Passageiro B"}'::jsonb),
    (v_passenger_history, 'passenger-history-021@kambago.ao', now(), '{"role":"passenger","full_name":"Passageiro histórico"}'::jsonb),
    (v_passenger_delete, 'passenger-delete-021@kambago.ao', now(), '{"role":"passenger","full_name":"Passageiro eliminável"}'::jsonb)
  on conflict (id) do nothing;

  insert into public.profiles (
    id, full_name, phone, email, role, account_status,
    phone_verified, email_verified, consent_terms_at, consent_privacy_at,
    driver_review_status
  ) values
    (v_admin, 'Admin 021', '+244923021001', 'admin-021@kambago.ao', 'admin', 'ativa', true, true, null, null, 'aprovado'),
    (v_driver, 'Motorista 021', '+244923021002', 'driver-021@kambago.ao', 'driver', 'pendente', false, true, null, null, 'pendente'),
    (v_suspended_driver, 'Motorista suspenso', '+244923021003', 'suspended-021@kambago.ao', 'driver', 'suspensa', true, true, null, null, 'pendente'),
    (v_vehicle_driver, 'Motorista veículo', '+244923021004', 'vehicle-driver-021@kambago.ao', 'driver', 'ativa', true, true, null, null, 'aprovado'),
    (v_rejected_driver, 'Motorista rejeitado', '+244923021005', 'rejected-021@kambago.ao', 'driver', 'pendente', false, true, null, null, 'pendente'),
    (v_passenger_a, 'Passageiro A', '+244923021006', 'passenger-a-021@kambago.ao', 'passenger', 'ativa', false, true, '2000-01-01T00:00:00Z', '2000-01-01T00:00:00Z', 'pendente'),
    (v_passenger_b, 'Passageiro B', '+244923021006', 'passenger-b-021@kambago.ao', 'passenger', 'ativa', false, true, null, null, 'pendente'),
    (v_passenger_history, 'Passageiro histórico', '+244923021008', 'passenger-history-021@kambago.ao', 'passenger', 'ativa', false, true, null, null, 'pendente'),
    (v_passenger_delete, 'Passageiro eliminável', '+244923021009', 'passenger-delete-021@kambago.ao', 'passenger', 'ativa', false, true, null, null, 'pendente')
  on conflict (id) do nothing;

  insert into public.vehicles (
    id, driver_id, plate, brand, legal_capacity, is_verified,
    rejection_reason, reviewed_at, reviewed_by
  ) values (
    v_vehicle, v_vehicle_driver, 'LD-021-01', 'Teste', 4, true,
    'Revisão antiga', now(), v_admin
  ) on conflict (id) do nothing;

  insert into public.trips (
    id, driver_id, vehicle_id, status, origin_name, origin_lat, origin_lng,
    destination_name, destination_lat, destination_lng, total_estimated_kz,
    available_seats, departure_at
  ) values (
    v_trip, v_vehicle_driver, v_vehicle, 'cancelada', 'Zango', -8.99, 13.36,
    'Mutamba', -8.81, 13.23, 1000, 1, now() - interval '1 day'
  ) on conflict (id) do nothing;

  insert into public.payments (trip_id, passenger_id, amount_kz, method, status)
  values (v_trip, v_passenger_history, 1000, 'dinheiro', 'pendente')
  on conflict do nothing;
end;
$$;

select is(
  (select consent_terms_at from public.profiles where id = 'a0210000-0000-4000-8000-000000000006'),
  (select created_at from auth.users where id = 'a0210000-0000-4000-8000-000000000006'),
  'O consentimento usa o relógio do servidor, não a data enviada pelo cliente'
);
select is(
  (select consent_privacy_at from public.profiles where id = 'a0210000-0000-4000-8000-000000000006'),
  (select created_at from auth.users where id = 'a0210000-0000-4000-8000-000000000006'),
  'A data de privacidade é gravada pelo servidor'
);
select is(
  (select count(*)::integer from public.profiles where phone = '+244923021006' and not phone_verified),
  2,
  'Números iguais ainda não verificados podem coexistir'
);
update public.profiles
set phone_verified = true
where id = 'a0210000-0000-4000-8000-000000000006';
select throws_ok(
  $$update public.profiles set phone_verified = true where id = 'a0210000-0000-4000-8000-000000000007'$$,
  '23505',
  null,
  'A unicidade é aplicada quando um telefone é verificado'
);

select set_config('request.jwt.claim.sub', 'a0210000-0000-4000-8000-000000000006', true);
set local role authenticated;
select throws_ok(
  $$update public.profiles set email = 'forged@kambago.ao' where id = 'a0210000-0000-4000-8000-000000000006'$$,
  'P0001',
  'Campos de identidade e revisão só podem ser alterados pelo servidor.',
  'O cliente não pode alterar o e-mail de perfil directamente'
);
select throws_ok(
  $$update public.profiles set phone = '+244923021010' where id = 'a0210000-0000-4000-8000-000000000006'$$,
  'P0001',
  'Campos de identidade e revisão só podem ser alterados pelo servidor.',
  'O cliente não pode alterar o telefone de perfil directamente'
);
select throws_ok(
  $$update public.profiles set phone_verified = false where id = 'a0210000-0000-4000-8000-000000000006'$$,
  'P0001',
  'Campos de identidade e revisão só podem ser alterados pelo servidor.',
  'O cliente não pode retirar a verificação de telefone directamente'
);
select throws_ok(
  $$update public.profiles set consent_terms_at = now() where id = 'a0210000-0000-4000-8000-000000000006'$$,
  'P0001',
  'Campos de identidade e revisão só podem ser alterados pelo servidor.',
  'O cliente não pode alterar o registo de consentimento'
);
select throws_ok(
  $$select public.verify_driver_phone_admin('a0210000-0000-4000-8000-000000000002')$$,
  'P0001',
  'Apenas administradores podem verificar telefones.',
  'Um passageiro não pode confirmar manualmente o telefone de motorista'
);
select set_config('request.jwt.claim.sub', 'a0210000-0000-4000-8000-000000000008', true);
select throws_ok(
  $$select public.request_account_deletion()$$,
  'P0001',
  'A conta tem histórico de viagens, veículos ou pagamentos que deve ser preservado; contacte o suporte para revisão.',
  'A eliminação de conta com histórico é bloqueada'
);
reset role;
select is(
  (select count(*)::integer from public.payments where passenger_id = 'a0210000-0000-4000-8000-000000000008'),
  1,
  'O pedido bloqueado preserva o pagamento histórico'
);

select set_config('request.jwt.claim.sub', 'a0210000-0000-4000-8000-000000000009', true);
set local role authenticated;
select lives_ok(
  $$select public.request_account_deletion()$$,
  'Uma conta sem registos operacionais pode ser eliminada'
);
reset role;
select ok(
  not exists (select 1 from auth.users where id = 'a0210000-0000-4000-8000-000000000009')
  and not exists (select 1 from public.profiles where id = 'a0210000-0000-4000-8000-000000000009'),
  'A eliminação elegível remove a identidade Auth e o perfil'
);
select ok(
  exists (
    select 1 from public.audit_logs
    where action = 'account_deletion_requested'
      and entity_type = 'profiles'
      and entity_id = 'a0210000-0000-4000-8000-000000000009'
      and actor_id is null
  ),
  'O evento de eliminação permanece auditável sem conservar actor_id activo'
);

select set_config('request.jwt.claim.sub', 'a0210000-0000-4000-8000-000000000001', true);
set local role authenticated;
select throws_ok(
  $$select public.request_account_deletion()$$,
  'P0001',
  'Contas administrativas não podem ser eliminadas por este método.',
  'Um administrador não pode eliminar a própria conta por esta RPC'
);
select throws_ok(
  $$select public.approve_driver('a0210000-0000-4000-8000-000000000002')$$,
  'P0001',
  'O motorista precisa de e-mail e telefone verificados antes da aprovação.',
  'A aprovação exige e-mail e telefone verificados'
);
select lives_ok(
  $$select public.verify_driver_phone_admin('a0210000-0000-4000-8000-000000000002')$$,
  'O administrador pode confirmar manualmente o telefone de motorista'
);
select is(
  (select phone_verified from public.profiles where id = 'a0210000-0000-4000-8000-000000000002'),
  true,
  'A verificação manual é persistida'
);
select lives_ok(
  $$select public.approve_driver('a0210000-0000-4000-8000-000000000002')$$,
  'O motorista elegível pode ser aprovado'
);
select ok(
  (select account_status = 'ativa' and driver_review_status = 'aprovado' and not is_available
   from public.profiles where id = 'a0210000-0000-4000-8000-000000000002'),
  'A aprovação activa o motorista e continua a iniciar indisponível'
);
select throws_ok(
  $$select public.approve_driver('a0210000-0000-4000-8000-000000000003')$$,
  'P0001',
  'Uma conta suspensa não pode ser aprovada.',
  'A fila de aprovação não reactiva uma conta suspensa'
);
select throws_ok(
  $$select public.set_account_status_admin('a0210000-0000-4000-8000-000000000003', 'ativa')$$,
  'P0001',
  'Motoristas precisam de aprovação e telefone verificado para serem activados.',
  'A reactivação exige aprovação e telefone verificado'
);
select lives_ok(
  $$select public.reject_driver('a0210000-0000-4000-8000-000000000005', 'Documentação incompleta')$$,
  'A rejeição de motorista é registada sem suspender nem aprovar a conta'
);
reset role;
select ok(
  (select account_status = 'pendente'
      and driver_review_status = 'rejeitado'
      and driver_rejection_reason = 'Documentação incompleta'
   from public.profiles where id = 'a0210000-0000-4000-8000-000000000005'),
  'A rejeição tem estado próprio e mantém a conta operacionalmente bloqueada'
);

update auth.users
set phone = '+244923021012'
where id = 'a0210000-0000-4000-8000-000000000002';
select ok(
  (select phone = '+244923021012'
      and not phone_verified
      and account_status = 'pendente'
      and driver_review_status = 'pendente'
      and not is_available
   from public.profiles where id = 'a0210000-0000-4000-8000-000000000002'),
  'A mudança de telefone via Auth invalida verificação e aprovação de motorista'
);
update auth.users
set phone_confirmed_at = now()
where id = 'a0210000-0000-4000-8000-000000000002';
select ok(
  (select phone = '+244923021012'
      and phone_verified
      and account_status = 'pendente'
      and driver_review_status = 'pendente'
   from public.profiles where id = 'a0210000-0000-4000-8000-000000000002'),
  'A confirmação Auth volta a verificar o telefone sem reaprovar o motorista'
);

select set_config('request.jwt.claim.sub', 'a0210000-0000-4000-8000-000000000004', true);
set local role authenticated;
select throws_ok(
  $$insert into public.vehicles (driver_id, plate, brand, legal_capacity, is_verified)
    values ('a0210000-0000-4000-8000-000000000004', 'LD-021-02', 'Teste', 4, true)$$,
  'P0001',
  'Apenas administradores podem definir a revisão de um veículo.',
  'O motorista não pode criar veículo já verificado'
);
update public.vehicles
set legal_capacity = 5
where id = 'a0210000-0000-4000-8000-000000000010';
reset role;
select ok(
  (select not is_verified
      and rejection_reason is null
      and reviewed_at is null
      and reviewed_by is null
   from public.vehicles where id = 'a0210000-0000-4000-8000-000000000010'),
  'Alterar dados do veículo invalida a aprovação anterior'
);
select set_config('request.jwt.claim.sub', 'a0210000-0000-4000-8000-000000000004', true);
set local role authenticated;
select throws_ok(
  $$update public.vehicles set is_verified = true where id = 'a0210000-0000-4000-8000-000000000010'$$,
  'P0001',
  'A revisão do veículo só pode ser alterada pelo servidor.',
  'O motorista não pode voltar a verificar o veículo directamente'
);
reset role;
select set_config('request.jwt.claim.sub', 'a0210000-0000-4000-8000-000000000004', true);
set local role authenticated;
update public.profiles
set intt_registration_number = 'REG-021'
where id = 'a0210000-0000-4000-8000-000000000004';
reset role;
select ok(
  (select account_status = 'pendente'
      and driver_review_status = 'pendente'
      and not is_available
   from public.profiles where id = 'a0210000-0000-4000-8000-000000000004'),
  'Alterar o registo do motorista obriga a nova revisão'
);

select * from finish();
rollback;
