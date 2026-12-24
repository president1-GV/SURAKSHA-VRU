-- Tighten RLS policies to eliminate multiple_permissive_policies warnings.

-- Devices: replace FOR ALL policy with explicit write-only policies so SELECT has exactly one policy.
drop policy if exists "devices_manage_officers" on public.devices;

create policy "devices_insert_officers"
  on public.devices for insert
  to authenticated
  with check (suraksha_private.is_officer_or_above());

create policy "devices_update_officers"
  on public.devices for update
  to authenticated
  using (suraksha_private.is_officer_or_above())
  with check (suraksha_private.is_officer_or_above());

create policy "devices_delete_officers"
  on public.devices for delete
  to authenticated
  using (suraksha_private.is_officer_or_above());

-- Profiles: consolidate self name-only update and admin update into one single UPDATE policy.
drop policy if exists "profiles_update_self_name_only" on public.profiles;
drop policy if exists "profiles_update_admin" on public.profiles;

create policy "profiles_update_self_or_admin"
  on public.profiles for update
  to authenticated
  using (suraksha_private.is_admin() or (select auth.uid()) = id)
  with check (
    suraksha_private.is_admin()
    or (
      (select auth.uid()) = id
      and role = (select p.role from public.profiles p where p.id = (select auth.uid()))
      and account_status = (select p.account_status from public.profiles p where p.id = (select auth.uid()))
    )
  );
