begin;
select extensions.plan(4);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at
) values
  (
    '00000000-0000-4000-8000-00000000a001',
    'authenticated',
    'authenticated',
    'mihwar-auth-a@example.test',
    '',
    now(),
    now(),
    now()
  ),
  (
    '00000000-0000-4000-8000-00000000a002',
    'authenticated',
    'authenticated',
    'mihwar-auth-b@example.test',
    '',
    now(),
    now(),
    now()
  );

select extensions.ok(
  exists (
    select 1 from public.mihwer_users
    where id = '00000000-0000-4000-8000-00000000a001'
  ),
  'new Supabase Auth users receive a matching Mihwar profile'
);

select extensions.ok(
  exists (
    select 1 from public.mihwer_users
    where id = '00000000-0000-4000-8000-00000000a002'
  ),
  'each Auth identity receives a product-local profile'
);

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"role":"authenticated","sub":"00000000-0000-4000-8000-00000000a001","mihwer_user_id":"00000000-0000-4000-8000-00000000a002"}',
  true
);
select extensions.is(
  public.start_own_trial() ->> 'status',
  'trial_active',
  'trial access is provisioned for the verified Supabase subject'
);
select extensions.is(
  mihwer_private.current_user_id(),
  '00000000-0000-4000-8000-00000000a001'::uuid,
  'verified Supabase Auth subject takes precedence over a legacy owner claim'
);

select * from extensions.finish();
rollback;
