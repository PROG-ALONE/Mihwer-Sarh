begin;

-- Signed uploads land in a non-usable staging bucket; finalize promotes them into
-- mihwer-private with a fresh entitlement snapshot, so the unchanged strict guard
-- (mihwer_private_storage_write_guard) still decides every private write.

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values (
  'mihwer-upload-staging',
  'mihwer-upload-staging',
  false,
  20971520,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'text/plain']::text[]
)
on conflict (id) do nothing;

do $$
declare
  bucket storage.buckets%rowtype;
begin
  select * into bucket from storage.buckets where id = 'mihwer-upload-staging';
  if not found
    or bucket.name <> 'mihwer-upload-staging'
    or bucket.public is distinct from false
    or bucket.file_size_limit is distinct from 20971520
    or bucket.allowed_mime_types is distinct from
      array['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'text/plain']::text[] then
    raise exception 'mihwer_staging_bucket_configuration_conflict';
  end if;
  if exists (select 1 from pg_catalog.pg_policies where schemaname = 'storage' and policyname like 'mihwer_staging_%') then
    raise exception 'mihwer_staging_policy_name_conflict';
  end if;
end;
$$;

-- Writes require a fresh entitlement (current_user_id); reads and deletes only require
-- a verified owner (read_user_id) so expired accounts can clean up their own staging bytes.
create policy mihwer_staging_object_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'mihwer-upload-staging'
    and (storage.foldername(name))[1] = mihwer_private.read_user_id()::text
  );
create policy mihwer_staging_object_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'mihwer-upload-staging'
    and (storage.foldername(name))[1] = mihwer_private.current_user_id()::text
  );
create policy mihwer_staging_object_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'mihwer-upload-staging'
    and (storage.foldername(name))[1] = mihwer_private.current_user_id()::text
  )
  with check (
    bucket_id = 'mihwer-upload-staging'
    and (storage.foldername(name))[1] = mihwer_private.current_user_id()::text
  );
create policy mihwer_staging_object_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'mihwer-upload-staging'
    and (storage.foldername(name))[1] = mihwer_private.read_user_id()::text
  );
create policy mihwer_staging_guard_select on storage.objects
  as restrictive for select to public
  using (
    bucket_id <> 'mihwer-upload-staging'
    or (storage.foldername(name))[1] = mihwer_private.read_user_id()::text
  );
create policy mihwer_staging_guard_insert on storage.objects
  as restrictive for insert to public
  with check (
    bucket_id <> 'mihwer-upload-staging'
    or (storage.foldername(name))[1] = mihwer_private.current_user_id()::text
  );
create policy mihwer_staging_guard_update on storage.objects
  as restrictive for update to public
  using (
    bucket_id <> 'mihwer-upload-staging'
    or (storage.foldername(name))[1] = mihwer_private.current_user_id()::text
  )
  with check (
    bucket_id <> 'mihwer-upload-staging'
    or (storage.foldername(name))[1] = mihwer_private.current_user_id()::text
  );
create policy mihwer_staging_guard_delete on storage.objects
  as restrictive for delete to public
  using (
    bucket_id <> 'mihwer-upload-staging'
    or (storage.foldername(name))[1] = mihwer_private.read_user_id()::text
  );

create function mihwer_private.enforce_upload_staging_access()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  parts text[];
  principal uuid;
  snapshot public.sarh_linked_access%rowtype;
begin
  if new.bucket_id <> 'mihwer-upload-staging' then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.bucket_id = new.bucket_id
    and (to_jsonb(new) - array['updated_at', 'last_accessed_at', 'path_tokens'])
      = (to_jsonb(old) - array['updated_at', 'last_accessed_at', 'path_tokens']) then
    return new;
  end if;

  parts := regexp_match(new.name,
    '^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(jpg|png|webp|pdf|txt)$');
  if parts is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  principal := parts[1]::uuid;

  -- Only an open upload slot may receive bytes; reused URLs after abort/ready/failed are rejected.
  if not exists (
    select 1 from public.attachments a
    where a.id = parts[2]::uuid
      and a.owner_id = principal
      and a.object_key = new.name
      and a.state = 'pending'
      and a.deleted_at is null
      and a.created_at + interval '2 hours' > statement_timestamp()
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.mihwer_users u
    where u.id = principal and u.status = 'active' and u.deleted_at is null
  ) or exists (
    select 1 from public.user_access ua where ua.owner_id = principal and ua.suspended_at is not null
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into snapshot from public.sarh_linked_access where owner_id = principal;
  if found then
    -- verified_until is deliberately ignored here: staging grants no capability, and
    -- finalize revalidates live against SARH before promotion into mihwer-private.
    if snapshot.status = 'lifetime'
      or (snapshot.status = 'trial_active'
        and snapshot.trial_started_at + interval '48 hours' > statement_timestamp()) then
      return new;
    end if;
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if coalesce(mihwer_private.access_status(principal), '') not in ('trial_active', 'activated') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function mihwer_private.enforce_upload_staging_access() from public, anon, authenticated;

create trigger mihwer_upload_staging_write_guard
  before insert or update on storage.objects
  for each row execute function mihwer_private.enforce_upload_staging_access();

-- Accounts without write entitlement may only close their own pending upload slots.
create policy attachments_abort_pending_own on public.attachments
  for update to authenticated
  using (owner_id = mihwer_private.read_user_id() and state = 'pending' and deleted_at is null)
  with check (owner_id = mihwer_private.read_user_id() and state = 'failed');

create function mihwer_private.restrict_unentitled_attachment_update()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  if mihwer_private.verified_user_id() is not null and mihwer_private.current_user_id() is null then
    if old.state <> 'pending' or new.state <> 'failed' or old.deleted_at is not null
      or (to_jsonb(new) - array['state', 'deleted_at']) <> (to_jsonb(old) - array['state', 'deleted_at']) then
      raise exception 'forbidden' using errcode = '42501';
    end if;
    new.deleted_at := statement_timestamp();
  end if;
  return new;
end;
$$;

revoke all on function mihwer_private.restrict_unentitled_attachment_update() from public, anon, authenticated;

create trigger attachments_restrict_unentitled_update
  before update on public.attachments
  for each row execute function mihwer_private.restrict_unentitled_attachment_update();

comment on function mihwer_private.enforce_upload_staging_access() is
  'Staging uploads require an open pending attachment slot and a non-expired, non-revoked entitlement; promotion into mihwer-private remains under the strict guard.';

commit;
