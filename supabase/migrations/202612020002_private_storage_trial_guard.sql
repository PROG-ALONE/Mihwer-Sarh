begin;

create function mihwer_private.enforce_storage_write_access()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  object_names text[] := '{}';
  object_name text;
  principal uuid;
begin
  if tg_op = 'UPDATE' then
    -- The generated path_tokens value is not populated in a BEFORE trigger.
    if (to_jsonb(new) - array['updated_at', 'last_accessed_at', 'path_tokens'])
      = (to_jsonb(old) - array['updated_at', 'last_accessed_at', 'path_tokens']) then
      return new;
    end if;
    if old.bucket_id = 'mihwer-private' then
      object_names := array_append(object_names, old.name);
    end if;
  end if;
  if new.bucket_id = 'mihwer-private' then
    object_names := array_append(object_names, new.name);
  end if;

  -- Signed uploads use Storage's privileged connection, so RLS alone cannot enforce expiry.
  foreach object_name in array object_names loop
    begin
      principal := split_part(object_name, '/', 1)::uuid;
    exception when invalid_text_representation then
      raise exception 'forbidden' using errcode = '42501';
    end;
    if coalesce(mihwer_private.access_status(principal), '') not in ('trial_active', 'activated') then
      raise exception 'forbidden' using errcode = '42501';
    end if;
  end loop;
  return new;
end;
$$;

revoke all on function mihwer_private.enforce_storage_write_access() from public, anon, authenticated;

create trigger mihwer_private_storage_write_guard
  before insert or update on storage.objects
  for each row execute function mihwer_private.enforce_storage_write_access();

comment on function mihwer_private.enforce_storage_write_access() is
  'Additional entitlement guard for private object content changes, including pre-signed privileged uploads; ownership RLS remains in force.';

commit;
