\pset format unaligned
\pset tuples_only on
SELECT json_build_object('table',c.relname,'rls',c.relrowsecurity,'force_rls',c.relforcerowsecurity,
  'columns',coalesce((SELECT json_agg(a.attname ORDER BY a.attnum) FROM pg_attribute a
    WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped),'[]'::json),
  'policies',coalesce((SELECT json_agg(json_build_object('name',p.polname,'command',p.polcmd,
    'roles',p.polroles::regrole[],'using',pg_get_expr(p.polqual,p.polrelid),
    'check',pg_get_expr(p.polwithcheck,p.polrelid)) ORDER BY p.polname)
    FROM pg_policy p WHERE p.polrelid=c.oid),'[]'::json))
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='public' AND c.relkind IN ('r','p') ORDER BY c.relname;
SELECT json_build_object('constraint',con.conname,'definition',pg_get_constraintdef(con.oid),
  'source',con.conrelid::regclass::text,'target',con.confrelid::regclass::text)
FROM pg_constraint con
WHERE con.contype='f' AND (con.conrelid='public.mihwer_users'::regclass
  OR con.confrelid='public.mihwer_users'::regclass)
ORDER BY con.conrelid::regclass::text,con.conname;
SELECT json_build_object('profile_constraint',conname,'definition',pg_get_constraintdef(oid))
FROM pg_constraint WHERE conrelid='public.mihwer_users'::regclass ORDER BY conname;
SELECT json_build_object('trigger',tgname,'definition',pg_get_triggerdef(oid))
FROM pg_trigger WHERE tgrelid IN ('public.mihwer_users'::regclass,'auth.users'::regclass)
  AND NOT tgisinternal ORDER BY tgrelid::regclass::text,tgname;
SELECT format(
  'SELECT %L AS source_table, %L AS source_column, count(*) AS dependent_rows FROM %s child JOIN public.mihwer_users p ON child.%I = p.id LEFT JOIN auth.users u ON u.id=p.id WHERE u.id IS NULL;',
  con.conrelid::regclass::text, a.attname, con.conrelid::regclass, a.attname)
FROM pg_constraint con
JOIN pg_attribute a ON a.attrelid=con.conrelid AND a.attnum=con.conkey[1]
WHERE con.contype='f' AND con.confrelid='public.mihwer_users'::regclass
  AND cardinality(con.conkey)=1 AND cardinality(con.confkey)=1
ORDER BY con.conrelid::regclass::text, a.attname
\gexec
