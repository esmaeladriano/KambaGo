-- Break mutually recursive RLS checks between trips and trip-owned records.
-- SECURITY DEFINER helpers return only whether the current user has a relation.

create or replace function public.is_current_user_trip_passenger(p_trip_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.trip_passengers tp
    where tp.trip_id = p_trip_id
      and tp.passenger_id = auth.uid()
  );
$$;

create or replace function public.is_current_user_trip_driver(p_trip_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.trips t
    where t.id = p_trip_id
      and t.driver_id = auth.uid()
  );
$$;

revoke all on function public.is_current_user_trip_passenger(uuid) from public, anon;
revoke all on function public.is_current_user_trip_driver(uuid) from public, anon;
grant execute on function public.is_current_user_trip_passenger(uuid) to authenticated;
grant execute on function public.is_current_user_trip_driver(uuid) to authenticated;

drop policy if exists "trips_select_private" on public.trips;
create policy "trips_select_private"
on public.trips for select
to authenticated
using (
  driver_id = auth.uid()
  or public.is_current_user_trip_passenger(id)
  or public.is_admin()
);

drop policy if exists "trip_requests_select_own" on public.trip_requests;
create policy "trip_requests_select_own"
on public.trip_requests for select
to authenticated
using (
  passenger_id = auth.uid()
  or public.is_current_user_trip_driver(trip_id)
  or public.is_admin()
);

drop policy if exists "trip_stops_select" on public.trip_stops;
create policy "trip_stops_select"
on public.trip_stops for select
to authenticated
using (
  passenger_id = auth.uid()
  or public.is_current_user_trip_driver(trip_id)
  or public.is_admin()
);

drop policy if exists "payments_select" on public.payments;
create policy "payments_select"
on public.payments for select
to authenticated
using (
  passenger_id = auth.uid()
  or public.is_current_user_trip_driver(trip_id)
  or public.is_admin()
);

drop policy if exists "trip_passengers_select" on public.trip_passengers;
create policy "trip_passengers_select"
on public.trip_passengers for select
to authenticated
using (
  passenger_id = auth.uid()
  or public.is_current_user_trip_driver(trip_id)
  or public.is_admin()
);

revoke update on public.notifications from public, anon, authenticated;
grant update (is_read) on public.notifications to authenticated;
