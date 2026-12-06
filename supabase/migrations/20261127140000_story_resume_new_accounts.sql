begin;

create or replace function mihwer_private.provision_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  created_profile uuid;
begin
  insert into public.mihwer_users(id)
  values (new.id)
  on conflict (id) do nothing
  returning id into created_profile;

  if created_profile is not null then
    insert into public.user_preferences(owner_id, story_step)
    values (created_profile, 0)
    on conflict (owner_id) do nothing;
  end if;
  return new;
end;
$$;

revoke all on function mihwer_private.provision_auth_user() from public, anon, authenticated;

comment on function mihwer_private.provision_auth_user() is
  'Creates the product profile and initial basic story state for new Auth users; existing profiles remain unchanged.';

commit;
