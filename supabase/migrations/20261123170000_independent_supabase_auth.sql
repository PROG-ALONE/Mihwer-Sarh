begin;

create or replace function mihwer_private.current_user_id()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
declare
  principal uuid;
begin
  principal := mihwer_private.verified_user_id();
  if principal is null then
    return null;
  end if;
  if mihwer_private.access_status(principal) not in ('trial_active', 'activated') then
    return null;
  end if;
  return principal;
end;
$$;

create or replace function mihwer_private.verified_user_id()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
declare
  principal uuid;
  claim text;
begin
  claim := nullif(auth.jwt() ->> 'sub', '');
  if claim is null then
    claim := nullif(auth.jwt() ->> 'mihwer_user_id', '');
  end if;
  if claim is null then
    return null;
  end if;
  principal := claim::uuid;
  if not exists (
    select 1
    from public.mihwer_users u
    where u.id = principal and u.deleted_at is null
  ) then
    return null;
  end if;
  return principal;
exception
  when invalid_text_representation then
    return null;
end;
$$;

create or replace function mihwer_private.provision_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  insert into public.mihwer_users(id)
  values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function mihwer_private.provision_auth_user() from public, anon, authenticated;

drop trigger if exists mihwer_provision_auth_user on auth.users;
create trigger mihwer_provision_auth_user
  after insert on auth.users
  for each row execute function mihwer_private.provision_auth_user();

comment on function mihwer_private.current_user_id() is
  'Resolves the active Mihwar owner from the verified Supabase Auth sub claim; legacy verified Mihwar claims are accepted only when sub is absent.';
comment on function mihwer_private.provision_auth_user() is
  'Creates a Mihwar profile for a new product-local Supabase Auth user without modifying existing profiles or records.';

commit;
