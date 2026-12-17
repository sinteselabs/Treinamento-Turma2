-- 04-04 (2/2: reconciliation and Cron) · FR-15 / D-010 / D-011 / T-009 / T-030.
-- Needs 04-04 (1/2): responses.attempt_count / next_attempt_at / lease_token and the queue.

-- Run by the scheduler. Rejected, blocked, published and deleted are never requeued.
create function public.automation_reconcile(p_limit integer default 100)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_row record;
  v_count integer := 0;
begin
  -- Consumer lost during or after the send: the channel may have the reply, look it up first.
  update public.responses set status = 'uncertain_result', lease_token = null, queue_token = null,
         last_error_code = 'consumer_lost', updated_at = now()
   where origin = 'ai' and status = 'publishing' and next_attempt_at <= now();

  update public.responses set status = 'temporary_failure', lease_token = null, queue_token = null,
         next_attempt_at = null,
         last_error_code = coalesce(last_error_code, 'attempts_exhausted'), updated_at = now()
   where origin = 'ai' and next_attempt_at <= now()
     and status in ('pending', 'generating', 'validating', 'ready', 'temporary_failure')
     and attempt_count >= private.automation_max_attempts();

  -- Each enqueue issues a new ticket (queue_token); only a message carrying it can reserve the row.
  for v_row in
    with due as (
      select id from public.responses
       where origin = 'ai' and next_attempt_at <= now()
         and status in ('pending', 'generating', 'validating', 'ready', 'temporary_failure',
                        'uncertain_result')
       order by next_attempt_at
       limit p_limit
       for update skip locked
    )
    update public.responses r set lease_token = null, queue_token = gen_random_uuid(),
           next_attempt_at = now() + interval '10 minutes', updated_at = now()
      from due where r.id = due.id
    returning r.id, r.queue_token
  loop
    perform pgmq.send('automation',
      jsonb_build_object('response_id', v_row.id, 'queue_token', v_row.queue_token));
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke all on function public.automation_reconcile(integer) from public, anon, authenticated;
grant execute on function public.automation_reconcile(integer) to service_role;

-- Cron calls the Edge Functions with a dedicated secret kept in Vault, never in Git.
-- Until automation_project_url and automation_cron_secret exist in Vault, the jobs do nothing.
create function private.automation_invoke(p_function text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'automation_project_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'automation_cron_secret';
  if v_url is null or v_secret is null then
    return null;
  end if;
  return net.http_post(
    url := v_url || '/functions/v1/' || p_function,
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret,
                                  'Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 150000);
end;
$$;
revoke all on function private.automation_invoke(text) from public;

-- Plain PostgreSQL (CI) has no pgmq, pg_cron or pg_net: the schema above still applies.
do $$
begin
  if not exists (select from pg_available_extensions where name = 'pgmq')
     or not exists (select from pg_available_extensions where name = 'pg_cron')
     or not exists (select from pg_available_extensions where name = 'pg_net') then
    raise notice 'pgmq, pg_cron ou pg_net indisponível: fila e jobs da automação não criados';
    return;
  end if;
  create extension if not exists pg_net with schema extensions;
  create extension if not exists pg_cron with schema pg_catalog;
  -- ponytail: fixed intervals sized for the Free quota (~52k invocations/month); tune from T-030.
  perform cron.schedule('automation-scheduler', '*/5 * * * *',
                        $job$select private.automation_invoke('automation-scheduler')$job$);
  perform cron.schedule('automation-consumer', '* * * * *',
                        $job$select private.automation_invoke('automation-consumer')$job$);
end;
$$;
