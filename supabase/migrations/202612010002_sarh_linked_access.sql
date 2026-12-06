begin;

create table public.sarh_linked_access (
  owner_id uuid primary key references public.mihwer_users(id) on delete restrict,
  sarh_user_id uuid not null unique,
  status text not null check(status in ('lifetime','trial_active','trial_expired','revoked')),
  trial_started_at timestamptz not null,
  verified_at timestamptz not null,
  verified_until timestamptz not null
);
alter table public.sarh_linked_access enable row level security;
alter table public.sarh_linked_access force row level security;
revoke all on public.sarh_linked_access from public, anon, authenticated;

create function public.sync_sarh_linked_access(p_owner uuid,p_sarh_user uuid,p_status text,p_trial_started timestamptz,p_verified timestamptz)
returns jsonb language plpgsql security definer set search_path = '' set row_security = off as $$
begin
  if p_verified is null or p_verified<statement_timestamp()-interval '120 seconds' or p_verified>statement_timestamp()+interval '10 seconds'
    or p_trial_started is null or p_trial_started>statement_timestamp()+interval '10 seconds' then
    raise exception 'stale_or_invalid_verification' using errcode='22023';
  end if;
  insert into public.sarh_linked_access(owner_id,sarh_user_id,status,trial_started_at,verified_at,verified_until)
  values(p_owner,p_sarh_user,p_status,p_trial_started,p_verified,p_verified+interval '90 seconds')
  on conflict(owner_id) do update set status=excluded.status,trial_started_at=excluded.trial_started_at,
    verified_at=excluded.verified_at,verified_until=excluded.verified_until
    where public.sarh_linked_access.sarh_user_id=excluded.sarh_user_id
      and public.sarh_linked_access.verified_at<=excluded.verified_at;
  if not found then raise exception 'identity_conflict_or_stale_response' using errcode='42501'; end if;
  return jsonb_build_object('synced',true);
end $$;
revoke all on function public.sync_sarh_linked_access(uuid,uuid,text,timestamptz,timestamptz) from public, anon, authenticated;
grant execute on function public.sync_sarh_linked_access(uuid,uuid,text,timestamptz,timestamptz) to service_role;

create or replace function mihwer_private.access_status(principal uuid)
returns text language sql stable security definer set search_path = '' set row_security = off as $$
  select case
    when u.status<>'active' or a.suspended_at is not null then 'suspended'
    when s.owner_id is not null then case
      when s.verified_until<=statement_timestamp() then 'trial_expired'
      when s.status='lifetime' then 'activated'
      when s.status='trial_active' and s.trial_started_at+interval '72 hours'>statement_timestamp() then 'trial_active'
      else 'trial_expired' end
    when a.activated_until>statement_timestamp() then 'activated'
    when a.trial_started_at is null then 'trial_not_started'
    when a.trial_started_at+interval '72 hours'>statement_timestamp() then 'trial_active'
    else 'trial_expired' end
  from public.mihwer_users u
  left join public.user_access a on a.owner_id=u.id
  left join public.sarh_linked_access s on s.owner_id=u.id
  where u.id=principal and u.deleted_at is null
$$;
create function mihwer_private.read_user_id() returns uuid
language plpgsql stable security definer set search_path = '' set row_security = off as $$
declare principal uuid := mihwer_private.verified_user_id();
begin
  if exists(select 1 from public.sarh_linked_access where owner_id=principal)
    and exists(select 1 from public.mihwer_users u where u.id=principal and u.status='active' and u.deleted_at is null)
    and not exists(select 1 from public.user_access where owner_id=principal and suspended_at is not null) then
    return principal;
  end if;
  return mihwer_private.current_user_id();
end $$;
revoke all on function mihwer_private.read_user_id() from public, anon;
grant execute on function mihwer_private.read_user_id() to authenticated;

-- Only SELECT policies change; all existing write guards retain current_user_id().
do $$
declare p record;
begin
  for p in select schemaname,tablename,policyname,qual from pg_policies
    where schemaname in ('public','storage') and cmd='SELECT' and qual like '%mihwer_private.current_user_id()%'
  loop
    execute format('alter policy %I on %I.%I using (%s)',p.policyname,p.schemaname,p.tablename,
      replace(p.qual,'mihwer_private.current_user_id()','mihwer_private.read_user_id()'));
  end loop;
end $$;
create or replace function public.get_own_access_status() returns jsonb
language plpgsql security definer set search_path = '' set row_security = off as $$
declare principal uuid := mihwer_private.verified_user_id(); snapshot public.sarh_linked_access%rowtype;
  trial_start timestamptz; activation_end timestamptz;
begin
  if principal is null then raise exception 'unauthenticated' using errcode='42501'; end if;
  select * into snapshot from public.sarh_linked_access where owner_id=principal;
  if found then
    return jsonb_build_object('status',mihwer_private.access_status(principal),
      'trial_started_at',snapshot.trial_started_at,'trial_expires_at',snapshot.trial_started_at+interval '72 hours',
      'activated_until',null,'lifetime',snapshot.status='lifetime' and snapshot.verified_until>statement_timestamp(),
      'managed_by','sarh');
  end if;
  select trial_started_at,activated_until into trial_start,activation_end from public.user_access where owner_id=principal;
  return jsonb_build_object('status',mihwer_private.access_status(principal),'trial_started_at',trial_start,
    'trial_expires_at',trial_start+interval '72 hours','activated_until',activation_end);
end $$;
commit;
