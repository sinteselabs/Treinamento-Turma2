-- 04-04 (1/2) · T-009 / T-010 / T-030. Local/CI disposable databases only.
-- One call per statement: a check in the same statement as the call would not see its writes.
begin;

-- Plain PostgreSQL (CI) has no pgmq: a stand-in with the three calls the wrappers use.
do $$
begin
  if to_regnamespace('pgmq') is not null then
    return;
  end if;
  create schema pgmq;
  create table pgmq.q_automation (
    msg_id bigserial primary key,
    read_ct integer not null default 0,
    vt timestamptz not null default now(),
    message jsonb not null
  );
  create function pgmq.send(text, jsonb) returns setof bigint language sql as
    'insert into pgmq.q_automation (message) values ($2) returning msg_id';
  create function pgmq.read(text, integer, integer)
    returns table (msg_id bigint, read_ct integer, message jsonb) language sql as
    'update pgmq.q_automation q set read_ct = q.read_ct + 1, vt = now() + make_interval(secs => $2)
      where q.msg_id in (select v.msg_id from pgmq.q_automation v where v.vt <= now()
                          order by v.msg_id limit $3 for update skip locked)
     returning q.msg_id, q.read_ct, q.message';
  create function pgmq.delete(text, bigint) returns boolean language sql as
    'with d as (delete from pgmq.q_automation where msg_id = $2 returning 1) select exists (select from d)';
end;
$$;

create function pg_temp.expect(p_ok boolean, p_message text) returns void language plpgsql as $$
begin
  if p_ok is not true then
    raise exception '%', p_message;
  end if;
end;
$$;

create function pg_temp.state(p_id text) returns text language sql as $$
  select concat_ws(':', status, attempt_count, last_error_code,
                   case when next_attempt_at is null then 'paused'
                        when next_attempt_at > now() then 'later' else 'due' end,
                   case when lease_token is null then 'free' else 'leased' end)
    from public.responses where id = p_id
$$;

insert into public.commerces (id, name) values ('c1', 'Um');
insert into public.channel_connections (id, commerce_id, channel, status)
  values ('g', 'c1', 'google', 'connected');
insert into public.reviews (id, commerce_id, channel_connection_id, channel, external_review_id,
                            author_name, rating, review_text)
  select 'v' || n, 'c1', 'g', 'google', 'ext-' || n, 'Autor', 5, 'Texto'
    from generate_series(1, 9) n;
insert into public.responses (id, commerce_id, review_id, channel, origin, status, body,
                              published_at, deleted_at, next_attempt_at)
values
  ('happy',    'c1', 'v1', 'google', 'ai',    'pending',           null,    null,  null,  now()),
  ('human',    'c1', 'v2', 'google', 'human', 'pending',           null,    null,  null,  now()),
  ('done',     'c1', 'v3', 'google', 'ai',    'published',         'Oi',    now(), null,  now()),
  ('refused',  'c1', 'v4', 'google', 'ai',    'rejected',          null,    null,  null,  now()),
  ('blocked',  'c1', 'v5', 'google', 'ai',    'blocked',           null,    null,  null,  now()),
  ('gone',     'c1', 'v6', 'google', 'ai',    'deleted',           null,    null,  now(), now()),
  ('legacy',   'c1', 'v7', 'google', 'ai',    'pending',           null,    null,  null,  null),
  ('flaky',    'c1', 'v8', 'google', 'ai',    'temporary_failure', null,    null,  null,  null),
  ('crashed',  'c1', 'v9', 'google', 'ai',    'ready',             'Olá',   null,  null,  now());

do $$
declare
  v_fn text;
begin
  foreach v_fn in array array['public.automation_reserve(text,uuid)',
    'public.automation_advance(text,uuid,text,text,text,text,text)', 'public.automation_resume(text)',
    'public.automation_read(integer,integer)', 'public.automation_delete(bigint)'] loop
    perform pg_temp.expect(not has_function_privilege('anon', v_fn, 'execute')
      and not has_function_privilege('authenticated', v_fn, 'execute')
      and has_function_privilege('service_role', v_fn, 'execute'),
      'automation function exposed or unusable: ' || v_fn);
  end loop;
  begin
    update public.responses set status = 'unknown' where id = 'happy';
    raise exception 'unknown status accepted';
  exception when check_violation then null;
  end;
end;
$$;

-- T-010: duplicate delivery and concurrent consumers advance the response only once.
do $$
declare
  v_queue uuid := gen_random_uuid();
  v_first jsonb;
  v_second jsonb;
  v_token uuid;
  v_ok boolean;
  v_msg record;
begin
  -- As reconciliation does: the row gets a ticket and the message carries it.
  update public.responses set queue_token = v_queue where id = 'happy';
  perform pgmq.send('automation', jsonb_build_object('response_id', 'happy', 'queue_token', v_queue));
  select * into v_msg from public.automation_read(10, 300) where response_id = 'happy';
  perform pg_temp.expect(v_msg.queue_token = v_queue, 'queue ticket not read from the message');
  v_first := public.automation_reserve('happy', v_queue);
  v_second := public.automation_reserve('happy', v_queue);
  perform pg_temp.expect(v_first->>'status' = 'generating' and v_first->>'tone' = 'cordial'
    and v_first->'review'->>'external_review_id' = 'ext-1' and v_second is null,
    'generation reservation is not exclusive');
  v_token := (v_first->>'lease_token')::uuid;
  v_ok := public.automation_advance('happy', gen_random_uuid(), 'ready', 'Obrigado!');
  perform pg_temp.expect(not v_ok, 'foreign lease wrote a result');
  v_ok := public.automation_advance('happy', v_token, 'ready', 'Obrigado!', 'model-a');
  perform pg_temp.expect(v_ok and pg_temp.state('happy') = 'ready:1:later:free', 'owner could not record ready');

  -- The same consumer goes on to publish with its lease token as the ticket.
  v_first := public.automation_reserve('happy', v_token);
  v_second := public.automation_reserve('happy', v_token);
  v_ok := public.automation_advance('happy', v_token, 'published');
  perform pg_temp.expect(v_first->>'status' = 'publishing' and v_first->>'body' = 'Obrigado!'
    and v_second is null and not v_ok, 'publishing reservation is not exclusive');
  v_ok := public.automation_advance('happy', (v_first->>'lease_token')::uuid, 'published',
                                    p_external_reply_id => 'reply-1');
  v_second := public.automation_reserve('happy', (v_first->>'lease_token')::uuid);
  perform pg_temp.expect(v_ok and v_second is null and pg_temp.state('happy') = 'published:2:paused:free'
    and exists (select from public.responses where id = 'happy' and published_at is not null
                and ai_model = 'model-a' and external_reply_id = 'reply-1'),
    'published response is not terminal');

  v_ok := public.automation_delete(v_msg.msg_id);
  perform pg_temp.expect(v_ok, 'message not removed after the state was written');
  v_ok := public.automation_delete(v_msg.msg_id);
  perform pg_temp.expect(not v_ok, 'message removed twice');
end;
$$;

-- #90 review: a duplicate or stale message cannot skip the retry wait or resume a paused
-- row, and a consumer past its lease writes nothing even before reconciliation runs.
do $$
declare
  v_queue uuid := gen_random_uuid();
  v_reserved jsonb;
  v_lease uuid;
  v_ok boolean;
begin
  update public.responses set queue_token = v_queue where id = 'flaky';
  v_reserved := public.automation_reserve('flaky', v_queue);
  v_lease := (v_reserved->>'lease_token')::uuid;
  v_ok := public.automation_advance('flaky', v_lease, 'temporary_failure', p_error_code => 'quota');
  perform pg_temp.expect(v_ok and pg_temp.state('flaky') = 'temporary_failure:1:quota:later:free',
    'failure not recorded: ' || pg_temp.state('flaky'));
  perform pg_temp.expect(public.automation_reserve('flaky', v_queue) is null
    and public.automation_reserve('flaky', v_lease) is null,
    'duplicate message skipped the retry wait');

  update public.responses set next_attempt_at = null where id = 'flaky';
  perform pg_temp.expect(public.automation_reserve('flaky', v_queue) is null,
    'stale message resumed a paused row');

  v_queue := gen_random_uuid();
  update public.responses set queue_token = v_queue where id = 'flaky';
  v_reserved := public.automation_reserve('flaky', v_queue);
  update public.responses set next_attempt_at = now() - interval '1 second' where id = 'flaky';
  v_ok := public.automation_advance('flaky', (v_reserved->>'lease_token')::uuid, 'ready', 'Oi');
  perform pg_temp.expect(not v_ok and pg_temp.state('flaky') = 'generating:2:quota:due:leased',
    'consumer wrote after its lease expired: ' || pg_temp.state('flaky'));
end;
$$;
rollback;
