-- مِحوَر: إرسال الإشعارات في وقتها. القاعدة تختار المستحق كل دقيقة وترسله إلى /api/push، وهي خدمة بلا حالة تشفّر وترسل فقط.
create extension if not exists pg_net;
create extension if not exists pg_cron;

create or replace function mh.push_due() returns integer language plpgsql security definer set search_path = '' as $$
declare c mh.push_conf; r record; n int := 0;
begin
  select * into c from mh.push_conf; if c.priv is null then return 0; end if;
  for r in
    with due as (update mh.reminders set sent_at = now() where (user_id, key) in (select user_id, key from mh.reminders where sent_at is null and at <= now() order by at limit 300 for update skip locked) returning *)
    select jsonb_build_object('endpoint', p.endpoint, 'p256dh', p.p256dh, 'auth', p.auth) sub, jsonb_build_object('title', d.title, 'body', d.body, 'url', d.url, 'tag', d.key) msg
    from due d join mh.push p using (user_id) where d.at > now() - interval '30 minutes'
  loop
    perform net.http_post(url := c.url || '/api/push', body := jsonb_build_object('pub', c.pub, 'priv', c.priv, 'sub', r.sub, 'msg', r.msg), headers := '{"content-type":"application/json"}'::jsonb, timeout_milliseconds := 8000);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function mh.push_due() from public, anon, authenticated;

-- اشتراك أُلغي من الهاتف: خدمة الإرسال ترد 410 بعنوانه فنحذفه
create or replace function mh.push_clean() returns void language sql security definer set search_path = '' as $$
  delete from mh.push p using net._http_response h where h.status_code = 410 and h.content = p.endpoint;
  delete from mh.reminders where at < now() - interval '3 days';
  delete from mh.tries where at < now() - interval '1 day';
$$;
revoke all on function mh.push_clean() from public, anon, authenticated;
select cron.schedule('mh-push', '* * * * *', 'select mh.push_due()');
select cron.schedule('mh-clean', '*/20 * * * *', 'select mh.push_clean()');
