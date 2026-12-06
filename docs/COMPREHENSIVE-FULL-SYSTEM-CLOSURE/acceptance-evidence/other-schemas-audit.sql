\pset format unaligned
\pset tuples_only on
SELECT json_build_object('schema',n.nspname,'table',c.relname,'rls',c.relrowsecurity,'force_rls',c.relforcerowsecurity,
  'columns',coalesce((SELECT json_agg(a.attname ORDER BY a.attnum) FROM pg_attribute a
    WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped),'[]'::json),
  'policies',coalesce((SELECT json_agg(json_build_object('name',p.polname,'command',p.polcmd,
    'roles',p.polroles::regrole[],'using',pg_get_expr(p.polqual,p.polrelid),
    'check',pg_get_expr(p.polwithcheck,p.polrelid)) ORDER BY p.polname)
    FROM pg_policy p WHERE p.polrelid=c.oid),'[]'::json))
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname <> 'public' AND n.nspname NOT LIKE 'pg_%'
  AND n.nspname <> 'information_schema' AND c.relkind IN ('r','p')
ORDER BY n.nspname,c.relname;
