-- المنتج الذي أوقفه صَرح حمايةً لصاحبه لا يُفعّل محور، ويوقف تفعيلاً سبق من صَرح حتى يُرفع التوقيف ويُعاد الربط. البيانات تبقى.
begin;
do $$ declare d text := pg_get_functiondef('public.mh_sarh_link(text)'::regprocedure); a text := 'select e ->> ''status'' into st'; b text := 'a.paid_by = ''sarh'' and st = ''revoked'''; begin
  if position('frozen' in d) > 0 then return; end if; if position(a in d) = 0 or position(b in d) = 0 then raise exception 'mh_sarh_link changed'; end if;
  execute replace(replace(d, a, 'select case when e ->> ''frozen'' = ''true'' then ''frozen'' else e ->> ''status'' end into st'), b, 'a.paid_by = ''sarh'' and st in (''revoked'', ''frozen'')'); end $$;
commit;
