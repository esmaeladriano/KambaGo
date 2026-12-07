-- Harden identity, driver review and account deletion without changing historical records.

alter table public.profiles
  add column if not exists driver_review_status text;

with reset_drivers as (
  update public.profiles
  set account_status = 'pendente',
      is_available = false,
      driver_review_status = 'pendente'
  where role = 'driver'
    and account_status = 'ativa'
    and (
      not email_verified
      or not phone_verified
      or driver_rejection_reason is not null
    )
  returning id
)
insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
select
  null,
  'driver_approval_reset_missing_verification',
  'profiles',
  id::text,
  jsonb_build_object('migration', '021', 'reason', 'verification_or_review_incomplete')
from reset_drivers;

update public.profiles
set driver_review_status = case
  when role = 'driver' and driver_rejection_reason is not null then 'rejeitado'
  when role = 'driver'
       and account_status = 'ativa'
       and email_verified
       and phone_verified then 'aprovado'
  else 'pendente'
end
where driver_review_status is null;

alter table public.profiles
  alter column driver_review_status set default 'pendente',
  alter column driver_review_status set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_driver_review_status_check'
  ) then
    alter table public.profiles
      add constraint profiles_driver_review_status_check
      check (driver_review_status in ('pendente', 'aprovado', 'rejeitado'))
      not valid;
  end if;
end;
$$;

alter table public.profiles
  validate constraint profiles_driver_review_status_check;

do $$
declare
  v_duplicate_verified_phones bigint;
begin
  select count(*) into v_duplicate_verified_phones
  from (
    select phone
    from public.profiles
    where phone_verified and phone is not null
    group by phone
    having count(*) > 1
  ) duplicates;

  if v_duplicate_verified_phones > 0 then
    raise exception
      'Migration 021 bloqueada: % números verificados duplicados; reconciliar sem alterar histórico.',
      v_duplicate_verified_phones;
  end if;
end;
$$;

alter table public.profiles
  drop constraint if exists profiles_phone_key;

create unique index if not exists idx_profiles_phone_verified_unique
  on public.profiles (phone)
  where phone_verified and phone is not null;

create or replace function public.stamp_profile_consent_timestamps()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_metadata jsonb;
  v_created_at timestamptz;
  v_consent_recorded boolean;
begin
  select u.raw_user_meta_data, u.created_at
    into v_metadata, v_created_at
  from auth.users u
  where u.id = new.id;

  v_consent_recorded :=
    coalesce(v_metadata ->> 'accepted_legal_terms', 'false') = 'true'
    or (
      nullif(v_metadata ->> 'consent_terms_at', '') is not null
      and nullif(v_metadata ->> 'consent_privacy_at', '') is not null
    );

  if v_consent_recorded then
    new.consent_terms_at := v_created_at;
    new.consent_privacy_at := v_created_at;
  else
    new.consent_terms_at := null;
    new.consent_privacy_at := null;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_stamp_profile_consent_timestamps on public.profiles;
create trigger trg_stamp_profile_consent_timestamps
before insert on public.profiles
for each row execute function public.stamp_profile_consent_timestamps();
revoke all on function public.stamp_profile_consent_timestamps() from public, anon, authenticated;

create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if current_user in ('authenticated', 'anon') and not public.is_admin() then
    if new.role is distinct from old.role
       or new.account_status is distinct from old.account_status
       or new.email is distinct from old.email
       or new.phone is distinct from old.phone
       or new.phone_verified is distinct from old.phone_verified
       or new.email_verified is distinct from old.email_verified
       or new.consent_terms_at is distinct from old.consent_terms_at
       or new.consent_privacy_at is distinct from old.consent_privacy_at
       or new.intt_verification_status is distinct from old.intt_verification_status
       or new.driver_review_status is distinct from old.driver_review_status
       or new.driver_rejection_reason is distinct from old.driver_rejection_reason
       or new.driver_reviewed_at is distinct from old.driver_reviewed_at
       or new.driver_reviewed_by is distinct from old.driver_reviewed_by
    then
      raise exception 'Campos de identidade e revisão só podem ser alterados pelo servidor.';
    end if;

    if new.is_available is distinct from old.is_available
       and not exists (
         select 1
         from public.profiles p
         where p.id = auth.uid()
           and p.role = 'driver'
           and p.account_status = 'ativa'
       )
    then
      raise exception 'Somente motoristas ativos podem alterar disponibilidade.';
    end if;

    if new.role = 'driver'
       and new.intt_registration_number is distinct from old.intt_registration_number
    then
      new.account_status := case
        when old.account_status = 'suspensa' then 'suspensa'::public.account_status
        else 'pendente'::public.account_status
      end;
      new.is_available := false;
      new.driver_review_status := 'pendente';
      new.driver_rejection_reason := null;
      new.driver_reviewed_at := null;
      new.driver_reviewed_by := null;
    end if;
  end if;

  return new;
end;
$$;

create or replace function public.sync_profile_auth_identity()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if new.email is distinct from old.email
     or new.email_confirmed_at is distinct from old.email_confirmed_at
  then
    update public.profiles
    set email = nullif(lower(trim(coalesce(new.email, ''))), ''),
        email_verified = (
          new.email_confirmed_at is not null
          and (
            new.email is not distinct from old.email
            or new.email_confirmed_at is distinct from old.email_confirmed_at
          )
        )
    where id = new.id;
  end if;

  if new.phone is distinct from old.phone then
    update public.profiles
    set phone = nullif(trim(coalesce(new.phone, '')), ''),
        phone_verified = false,
        account_status = case
          when role = 'driver' and account_status <> 'suspensa'
            then 'pendente'::public.account_status
          else account_status
        end,
        is_available = case when role = 'driver' then false else is_available end,
        driver_review_status = case when role = 'driver' then 'pendente' else driver_review_status end,
        driver_rejection_reason = case when role = 'driver' then null else driver_rejection_reason end,
        driver_reviewed_at = case when role = 'driver' then null else driver_reviewed_at end,
        driver_reviewed_by = case when role = 'driver' then null else driver_reviewed_by end
    where id = new.id;
  elsif new.phone_confirmed_at is distinct from old.phone_confirmed_at then
    update public.profiles
    set phone = nullif(trim(coalesce(new.phone, '')), ''),
        phone_verified = (
          new.phone_confirmed_at is not null
          and nullif(trim(coalesce(new.phone, '')), '') is not null
        )
    where id = new.id;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_sync_profile_auth_identity on auth.users;
create trigger trg_sync_profile_auth_identity
after update of email, email_confirmed_at, phone, phone_confirmed_at on auth.users
for each row execute function public.sync_profile_auth_identity();
revoke all on function public.sync_profile_auth_identity() from public, anon, authenticated;

create or replace function public.verify_driver_phone_admin(p_driver_id uuid)
returns public.profiles
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
begin
  if v_uid is null or not public.is_admin() then
    raise exception 'Apenas administradores podem verificar telefones.';
  end if;

  select p.* into v_profile
  from public.profiles p
  where p.id = p_driver_id
    and p.role = 'driver'
  for update;

  if not found then
    raise exception 'Motorista não encontrado.';
  end if;
  if nullif(trim(coalesce(v_profile.phone, '')), '') is null then
    raise exception 'O motorista não tem telefone para verificar.';
  end if;
  if exists (
    select 1
    from public.profiles p
    where p.phone = v_profile.phone
      and p.phone_verified
      and p.id <> p_driver_id
  ) then
    raise exception 'Este telefone já está verificado noutra conta.';
  end if;

  update public.profiles
  set phone_verified = true
  where id = p_driver_id
  returning * into v_profile;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    v_uid,
    'driver_phone_verified_manually',
    'profiles',
    p_driver_id::text,
    jsonb_build_object('verified_at', statement_timestamp())
  );

  return v_profile;
end;
$$;

revoke all on function public.verify_driver_phone_admin(uuid) from public, anon;
grant execute on function public.verify_driver_phone_admin(uuid) to authenticated;

create or replace function public.approve_driver(p_driver_id uuid)
returns public.profiles
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
begin
  if v_uid is null or not public.is_admin() then
    raise exception 'Apenas administradores podem aprovar motoristas.';
  end if;

  select p.* into v_profile
  from public.profiles p
  where p.id = p_driver_id and p.role = 'driver'
  for update;

  if not found then
    raise exception 'Motorista não encontrado.';
  end if;
  if v_profile.account_status = 'suspensa' then
    raise exception 'Uma conta suspensa não pode ser aprovada.';
  end if;
  if not v_profile.email_verified or not v_profile.phone_verified then
    raise exception 'O motorista precisa de e-mail e telefone verificados antes da aprovação.';
  end if;

  update public.profiles
  set account_status = 'ativa',
      is_available = false,
      driver_review_status = 'aprovado',
      driver_rejection_reason = null,
      driver_reviewed_at = statement_timestamp(),
      driver_reviewed_by = v_uid
  where id = p_driver_id
  returning * into v_profile;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (v_uid, 'driver_approved', 'profiles', p_driver_id::text, '{}'::jsonb);

  return v_profile;
end;
$$;

revoke all on function public.approve_driver(uuid) from public, anon;
grant execute on function public.approve_driver(uuid) to authenticated;

create or replace function public.reject_driver(p_driver_id uuid, p_reason text)
returns public.profiles
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
begin
  if v_uid is null or not public.is_admin() then
    raise exception 'Apenas administradores podem rejeitar motoristas.';
  end if;
  if nullif(trim(coalesce(p_reason, '')), '') is null then
    raise exception 'Motivo da rejeição obrigatório.';
  end if;

  select p.* into v_profile
  from public.profiles p
  where p.id = p_driver_id and p.role = 'driver'
  for update;

  if not found then
    raise exception 'Motorista não encontrado.';
  end if;
  if v_profile.account_status = 'suspensa' then
    raise exception 'Uma conta suspensa não pode ser alterada pela fila de aprovação.';
  end if;

  update public.profiles
  set account_status = 'pendente',
      is_available = false,
      driver_review_status = 'rejeitado',
      driver_rejection_reason = trim(p_reason),
      driver_reviewed_at = statement_timestamp(),
      driver_reviewed_by = v_uid
  where id = p_driver_id
  returning * into v_profile;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    v_uid,
    'driver_rejected',
    'profiles',
    p_driver_id::text,
    jsonb_build_object('reason', trim(p_reason))
  );

  return v_profile;
end;
$$;

revoke all on function public.reject_driver(uuid, text) from public, anon;
grant execute on function public.reject_driver(uuid, text) to authenticated;

create or replace function public.set_account_status_admin(p_user_id uuid, p_status text)
returns public.profiles
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
  v_previous public.account_status;
begin
  if v_uid is null or not public.is_admin() then
    raise exception 'Apenas administradores podem alterar estados de conta.';
  end if;
  if p_status is null or p_status not in ('pendente', 'ativa', 'suspensa') then
    raise exception 'Estado de conta inválido.';
  end if;

  select p.* into v_profile
  from public.profiles p
  where p.id = p_user_id
  for update;

  if not found then
    raise exception 'Conta não encontrada.';
  end if;
  if p_status = 'ativa' and not v_profile.email_verified then
    raise exception 'A conta precisa de e-mail verificado para ser activada.';
  end if;
  if p_status = 'ativa'
     and v_profile.role = 'driver'
     and (
       v_profile.driver_review_status <> 'aprovado'
       or not v_profile.phone_verified
     )
  then
    raise exception 'Motoristas precisam de aprovação e telefone verificado para serem activados.';
  end if;

  v_previous := v_profile.account_status;
  update public.profiles
  set account_status = p_status::public.account_status,
      is_available = case when p_status = 'ativa' then is_available else false end
  where id = p_user_id
  returning * into v_profile;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    v_uid,
    'account_status_changed',
    'profiles',
    p_user_id::text,
    jsonb_build_object('previous_status', v_previous, 'new_status', p_status)
  );

  return v_profile;
end;
$$;

revoke all on function public.set_account_status_admin(uuid, text) from public, anon;
grant execute on function public.set_account_status_admin(uuid, text) to authenticated;

create or replace function public.prevent_vehicle_verification_escalation()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_identity_changed boolean;
begin
  if current_user not in ('authenticated', 'anon') or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.is_verified
       or new.rejection_reason is not null
       or new.reviewed_at is not null
       or new.reviewed_by is not null
    then
      raise exception 'Apenas administradores podem definir a revisão de um veículo.';
    end if;
    return new;
  end if;

  if new.driver_id is distinct from old.driver_id
     or new.is_verified is distinct from old.is_verified
     or new.rejection_reason is distinct from old.rejection_reason
     or new.reviewed_at is distinct from old.reviewed_at
     or new.reviewed_by is distinct from old.reviewed_by
  then
    raise exception 'A revisão do veículo só pode ser alterada pelo servidor.';
  end if;

  v_identity_changed :=
    new.plate is distinct from old.plate
    or new.brand is distinct from old.brand
    or new.model is distinct from old.model
    or new.color is distinct from old.color
    or new.legal_capacity is distinct from old.legal_capacity;

  if v_identity_changed then
    new.is_verified := false;
    new.rejection_reason := null;
    new.reviewed_at := null;
    new.reviewed_by := null;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_vehicles_guard_verification on public.vehicles;
create trigger trg_vehicles_guard_verification
before insert or update on public.vehicles
for each row execute function public.prevent_vehicle_verification_escalation();
revoke all on function public.prevent_vehicle_verification_escalation() from public, anon, authenticated;

create or replace function public.request_account_deletion()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
begin
  if v_uid is null then
    raise exception 'Autenticação obrigatória.';
  end if;

  select p.* into v_profile
  from public.profiles p
  where p.id = v_uid
  for update;

  if not found then
    raise exception 'Perfil da conta não encontrado.';
  end if;
  if v_profile.role = 'admin' then
    raise exception 'Contas administrativas não podem ser eliminadas por este método.';
  end if;

  if exists (select 1 from public.vehicles v where v.driver_id = v_uid)
     or exists (select 1 from public.trips t where t.driver_id = v_uid)
     or exists (select 1 from public.trip_stops s where s.passenger_id = v_uid)
     or exists (select 1 from public.trip_requests r where r.passenger_id = v_uid)
     or exists (select 1 from public.trip_passengers tp where tp.passenger_id = v_uid)
     or exists (select 1 from public.payments p where p.passenger_id = v_uid)
     or exists (select 1 from public.cancellation_records c where c.cancelled_by = v_uid)
     or exists (select 1 from public.mobility_incidents i where i.user_id = v_uid)
  then
    raise exception
      'A conta tem histórico de viagens, veículos ou pagamentos que deve ser preservado; contacte o suporte para revisão.';
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (v_uid, 'account_deletion_requested', 'profiles', v_uid::text, '{}'::jsonb);

  delete from auth.users where id = v_uid;
  if not found then
    raise exception 'Conta de autenticação não encontrada.';
  end if;
end;
$$;

revoke all on function public.request_account_deletion() from public, anon;
grant execute on function public.request_account_deletion() to authenticated;
