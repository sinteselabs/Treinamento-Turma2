-- 04-04 (1/2: states, reservation and queue) · FR-09 / FR-14 / FR-15 / D-010 / D-011 / T-009 / T-010 / T-030.
-- Queue base for the reply automation. The state lives in responses; pgmq only carries the ID.
-- next_attempt_at: when reconciliation may act on the row (lease end or retry time);
-- null means no automatic action (terminal or paused). lease_token: the consumer holding it.
-- queue_token: the ticket a queue message must carry to reserve the row (#90 review). Set
-- when the row is enqueued; reserving clears it, so a duplicate or stale message, a row
-- waiting out a retry and a paused row cannot be reserved.

alter table public.responses drop constraint responses_status_check;
alter table public.responses add constraint responses_status_check check (status in (
  'pending', 'generating', 'validating', 'ready', 'publishing', 'published',
  'temporary_failure', 'blocked', 'uncertain_result', 'rejected', 'deleted'
));

-- Added without default so existing rows are never picked up automatically.
alter table public.responses
  add column attempt_count integer not null default 0 check (attempt_count >= 0),
  add column next_attempt_at timestamptz,
  add column lease_token uuid,
  add column queue_token uuid;
alter table public.responses alter column next_attempt_at set default now();

create index idx_responses_automation_due on public.responses (next_attempt_at)
  where origin = 'ai' and next_attempt_at is not null;

-- Each move into generating or publishing counts one attempt.
create function private.automation_max_attempts() returns integer
language sql immutable as $$ select 6 $$;

-- Conditional reservation: only one consumer advances a response (T-010).
-- ready -> publishing; publishing with expired lease or uncertain_result -> lookup (uncertain_result),
-- never a blind resend; any other unfinished state -> generating.
create function public.automation_reserve(p_response_id text, p_queue_token uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_response public.responses;
begin
  begin
    update public.responses set
      status = case
        when status = 'ready' then 'publishing'
        when status in ('publishing', 'uncertain_result') then 'uncertain_result'
        else 'generating' end,
      attempt_count = attempt_count
        + case when status in ('publishing', 'uncertain_result') then 0 else 1 end,
      lease_token = gen_random_uuid(),
      queue_token = null,
      next_attempt_at = now() + interval '5 minutes',
      updated_at = now()
    where id = p_response_id and origin = 'ai'
      and status in ('pending', 'generating', 'validating', 'ready', 'temporary_failure',
                     'publishing', 'uncertain_result')
      and p_queue_token is not null and queue_token = p_queue_token
      and (status in ('publishing', 'uncertain_result')
           or attempt_count < private.automation_max_attempts())
    returning * into v_response;
  exception when unique_violation then
    -- idx_responses_one_published_per_review: the review already has a reply in flight or published.
    update public.responses set status = 'temporary_failure', lease_token = null, queue_token = null,
           next_attempt_at = null, last_error_code = 'review_already_answered', updated_at = now()
     where id = p_response_id;
    return null;
  end;
  if v_response.id is null then
    return null;
  end if;

  -- D-004: author data goes to the function only to be masked before the AI call.
  return (
    select jsonb_build_object(
      'lease_token', v_response.lease_token,
      'status', v_response.status,
      'body', v_response.body,
      'channel', v_response.channel,
      'tone', coalesce(v_response.tone, c.default_tone, 'cordial'),
      'review', jsonb_build_object(
        'external_review_id', r.external_review_id,
        'text', r.review_text,
        'rating', r.rating,
        'recommendation_type', r.recommendation_type,
        'author_name', r.author_name,
        'author_external_id', r.author_external_id))
      from public.reviews r
      left join public.automation_configs c on c.commerce_id = r.commerce_id
     where r.commerce_id = v_response.commerce_id and r.id = v_response.review_id
  );
end;
$$;

-- Records the result of a reserved step and releases the lease. A consumer whose lease
-- expired (5 min) writes nothing, even before reconciliation clears its token (#90 review).
-- After 'ready', the lease token becomes the queue ticket so the same consumer can go on
-- to publish; anything else waits for reconciliation.
create function public.automation_advance(
  p_response_id text,
  p_lease_token uuid,
  p_status text,
  p_body text default null,
  p_ai_model text default null,
  p_error_code text default null,
  p_external_reply_id text default null
) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_status is null or p_status not in ('ready', 'published', 'temporary_failure', 'blocked',
                                          'uncertain_result', 'rejected') then
    raise exception 'Invalid automation status' using errcode = '22023';
  end if;
  update public.responses set
    status = p_status,
    body = coalesce(p_body, body),
    ai_model = coalesce(p_ai_model, ai_model),
    last_error_code = p_error_code,
    external_reply_id = coalesce(p_external_reply_id, external_reply_id),
    published_at = case when p_status = 'published' then now() else published_at end,
    lease_token = null,
    queue_token = case when p_status = 'ready' then p_lease_token end,
    next_attempt_at = case
      when p_status in ('ready', 'uncertain_result') then now() + interval '5 minutes'
      -- Exhausted: paused with the reason visible, resumable by automation_resume.
      when p_status = 'temporary_failure' and attempt_count < private.automation_max_attempts()
        then now() + least(power(2, attempt_count), 60) * interval '1 minute'
    end,
    updated_at = now()
  where id = p_response_id and lease_token = p_lease_token and next_attempt_at > now();
  return found;
end;
$$;

-- After the cause is fixed: zero the attempts and let reconciliation requeue it.
create function public.automation_resume(p_response_id text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.responses set attempt_count = 0, next_attempt_at = now(), updated_at = now()
   where id = p_response_id and origin = 'ai'
     and status = 'temporary_failure' and next_attempt_at is null;
  return found;
end;
$$;

create function public.automation_read(p_quantity integer, p_visibility_seconds integer)
returns table (msg_id bigint, read_count integer, response_id text, queue_token uuid)
language plpgsql security definer set search_path = '' as $$
begin
  return query
    select m.msg_id, m.read_ct, m.message->>'response_id', (m.message->>'queue_token')::uuid
      from pgmq.read('automation', p_visibility_seconds, p_quantity) m;
end;
$$;

create function public.automation_delete(p_msg_id bigint)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  return pgmq.delete('automation', p_msg_id);
end;
$$;

revoke all on function public.automation_reserve(text, uuid),
  public.automation_advance(text, uuid, text, text, text, text, text),
  public.automation_resume(text), public.automation_read(integer, integer),
  public.automation_delete(bigint)
  from public, anon, authenticated;
grant execute on function public.automation_reserve(text, uuid),
  public.automation_advance(text, uuid, text, text, text, text, text),
  public.automation_resume(text), public.automation_read(integer, integer),
  public.automation_delete(bigint)
  to service_role;

-- Plain PostgreSQL (CI) has no pgmq: the wrappers above are created anyway (PL/pgSQL
-- resolves pgmq at call time). Where pgmq exists (preview), create the queue.
do $$
begin
  if not exists (select from pg_available_extensions where name = 'pgmq') then
    raise notice 'pgmq indisponível: fila da automação não criada';
    return;
  end if;
  create extension if not exists pgmq;
  if to_regclass('pgmq.q_automation') is null then
    perform pgmq.create('automation');
  end if;
end;
$$;
