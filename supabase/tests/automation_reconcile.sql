-- 04-04 (2/2) · T-009 / T-030. Reconciliation and Cron. Local/CI disposable databases only.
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

-- Current ticket (as issued by reconciliation) and a fresh one (as a later enqueue would issue).
create function pg_temp.ticket(p_id text) returns uuid language sql as $$
  select queue_token from public.responses where id = p_id
$$;
create function pg_temp.enqueue(p_id text) returns uuid language sql as $$
  update public.responses set queue_token = gen_random_uuid() where id = p_id returning queue_token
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
begin
  perform pg_temp.expect(not has_function_privilege('anon', 'public.automation_reconcile(integer)', 'execute')
    and not has_function_privilege('authenticated', 'public.automation_reconcile(integer)', 'execute')
    and has_function_privilege('service_role', 'public.automation_reconcile(integer)', 'execute'),
    'automation_reconcile exposed or unusable');
end;
$$;

-- Reconciliation enqueues only unfinished AI rows that are due, once.
do $$
declare
  v_count integer;
begin
  v_count := public.automation_reconcile();
  perform pg_temp.expect(v_count = 2, 'first reconciliation must enqueue 2, got ' || v_count);
  perform pg_temp.expect((select array_agg(message->>'response_id' order by message->>'response_id')
                            from pgmq.q_automation) = array['crashed', 'happy'],
                         'reconciliation enqueued the wrong rows');
  perform pg_temp.expect(not exists (select from pgmq.q_automation q
                                     join public.responses r on r.id = q.message->>'response_id'
                                     where r.queue_token is distinct from (q.message->>'queue_token')::uuid),
                         'message does not carry the row ticket');
  v_count := public.automation_reconcile();
  perform pg_temp.expect(v_count = 0, 'reconciliation enqueued the same rows twice');
end;
$$;

-- Consumer lost after ready and before publishing: the row goes back to publishing.
-- Consumer lost after the send: lookup first, never a blind resend (T-009).
do $$
declare
  v_reserved jsonb;
  v_token uuid;
  v_count integer;
  v_ok boolean;
begin
  v_reserved := public.automation_reserve('crashed', pg_temp.ticket('crashed'));
  v_token := (v_reserved->>'lease_token')::uuid;
  perform pg_temp.expect(v_reserved->>'status' = 'publishing', 'ready row was not resumed');
  update public.responses set next_attempt_at = now() - interval '1 second' where id = 'crashed';
  v_count := public.automation_reconcile();
  perform pg_temp.expect(v_count = 1 and pg_temp.state('crashed') = 'uncertain_result:1:consumer_lost:later:free',
    'expired publishing lease was not moved to lookup: ' || pg_temp.state('crashed'));
  v_ok := public.automation_advance('crashed', v_token, 'published');
  perform pg_temp.expect(not v_ok, 'stale consumer wrote after losing its lease');

  -- The unique index keeps blocking another reply for the review while the result is uncertain.
  begin
    insert into public.responses (id, commerce_id, review_id, channel, origin, status, body)
      values ('second', 'c1', 'v9', 'google', 'ai', 'publishing', 'Outra');
    raise exception 'second reply accepted while uncertain';
  exception when unique_violation then null;
  end;
  insert into public.responses (id, commerce_id, review_id, channel, origin, status, body)
    values ('second', 'c1', 'v9', 'google', 'ai', 'ready', 'Outra');
  v_reserved := public.automation_reserve('second', pg_temp.enqueue('second'));
  perform pg_temp.expect(v_reserved is null
    and pg_temp.state('second') = 'temporary_failure:0:review_already_answered:paused:free',
    'second reply was not held back: ' || pg_temp.state('second'));

  v_reserved := public.automation_reserve('crashed', pg_temp.ticket('crashed'));
  perform pg_temp.expect(v_reserved->>'status' = 'uncertain_result'
    and pg_temp.state('crashed') = 'uncertain_result:1:consumer_lost:later:leased',
    'lookup reservation must not count as an attempt');
  -- Inconclusive lookup keeps the block.
  v_ok := public.automation_advance('crashed', (v_reserved->>'lease_token')::uuid, 'uncertain_result',
                                    p_error_code => 'lookup_inconclusive');
  perform pg_temp.expect(v_ok and pg_temp.state('crashed') = 'uncertain_result:1:lookup_inconclusive:later:free',
    'inconclusive lookup released the block');
  -- Confirmed rejection is terminal and never requeued.
  v_reserved := public.automation_reserve('crashed', pg_temp.enqueue('crashed'));
  v_ok := public.automation_advance('crashed', (v_reserved->>'lease_token')::uuid, 'rejected',
                                    p_error_code => 'content_refused');
  perform pg_temp.expect(v_ok and pg_temp.state('crashed') = 'rejected:1:content_refused:paused:free',
    'rejection not recorded');
  v_count := public.automation_reconcile();
  v_reserved := public.automation_reserve('crashed', pg_temp.enqueue('crashed'));
  perform pg_temp.expect(v_count = 0 and v_reserved is null, 'rejected response was requeued');
end;
$$;

-- Exhausted retries pause in temporary_failure, visible and resumable (not rejected).
do $$
declare
  v_reserved jsonb;
  v_count integer;
  v_ok boolean;
begin
  update public.responses set attempt_count = private.automation_max_attempts() - 1 where id = 'flaky';
  v_reserved := public.automation_reserve('flaky', pg_temp.enqueue('flaky'));
  v_ok := public.automation_advance('flaky', (v_reserved->>'lease_token')::uuid, 'temporary_failure',
                                    p_error_code => 'quota');
  perform pg_temp.expect(v_ok and pg_temp.state('flaky') = 'temporary_failure:6:quota:paused:free',
    'exhausted response was not paused: ' || pg_temp.state('flaky'));
  v_reserved := public.automation_reserve('flaky', pg_temp.enqueue('flaky'));
  v_count := public.automation_reconcile();
  perform pg_temp.expect(v_reserved is null and v_count = 0, 'paused response was retried');

  v_ok := public.automation_resume('flaky');
  perform pg_temp.expect(v_ok, 'resume refused');
  v_ok := public.automation_resume('flaky');
  perform pg_temp.expect(not v_ok, 'resume accepted a row that is not paused');
  v_count := public.automation_reconcile();
  perform pg_temp.expect(v_count = 1 and pg_temp.state('flaky') = 'temporary_failure:0:quota:later:free',
    'resume did not requeue');

  -- A due row at the limit is paused by reconciliation, keeping a reason.
  update public.responses set attempt_count = private.automation_max_attempts(),
         next_attempt_at = now() - interval '1 second' where id = 'legacy';
  v_count := public.automation_reconcile();
  perform pg_temp.expect(v_count = 0
    and pg_temp.state('legacy') = 'temporary_failure:6:attempts_exhausted:paused:free',
    'reconciliation did not pause an exhausted row');
end;
$$;

-- With the real extensions (preview), both Cron jobs exist.
do $$
begin
  -- Nested so cron.job is only parsed where the extension exists.
  if exists (select from pg_extension where extname = 'pg_cron') then
    if (select count(*) from cron.job
         where jobname in ('automation-scheduler', 'automation-consumer')) <> 2 then
      raise exception 'automation Cron jobs missing';
    end if;
  end if;
end;
$$;
rollback;
