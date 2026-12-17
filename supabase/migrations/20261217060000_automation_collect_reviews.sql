-- 04-02 (2/2: synthetic review collection and automation pause) · FR-02 / FR-09 / FR-11 / D-008 / D-009 / D-011 / T-007 / T-010.
-- Service-role helpers used by automation-scheduler to ingest new synthetic reviews from 02-01/02-03
-- into public.reviews for connected simulated channels, plus pausing queued AI responses when disabled.

create function public.automation_simulated_connections(p_limit integer default 50)
returns table (
  connection_id text,
  commerce_id text,
  channel text,
  external_account_id text,
  connected_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select k.id, k.commerce_id, k.channel, k.external_account_id, k.connected_at
    from public.channel_connections k
    join public.commerces m on m.id = k.commerce_id and m.status = 'active'
   where k.mode = 'simulated' and k.status = 'connected' and k.connected_at is not null
   order by k.last_sync_at asc nulls first, k.connected_at asc
   limit greatest(coalesce(p_limit, 50), 1)
$$;

create function public.automation_store_reviews(
  p_connection_id text,
  p_reviews jsonb,
  p_sync_error text default null
) returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_conn public.channel_connections;
  v_inserted integer := 0;
begin
  select k.* into v_conn
    from public.channel_connections k
    join public.commerces m on m.id = k.commerce_id and m.status = 'active'
   where k.id = p_connection_id and k.mode = 'simulated' and k.status = 'connected'
     and k.connected_at is not null
     for update of k;
  if not found then
    return 0;
  end if;

  if p_sync_error is not null then
    update public.channel_connections
       set last_sync_at = now(), last_sync_status = 'error',
           last_sync_error = left(btrim(p_sync_error), 64), updated_at = now()
     where id = v_conn.id;
    return 0;
  end if;

  if p_reviews is not null and jsonb_typeof(p_reviews) <> 'array' then
    raise exception 'Invalid reviews payload' using errcode = '22023';
  end if;

  with incoming as (
    select
      btrim(item->>'external_review_id') as external_review_id,
      nullif(btrim(item->>'author_name'), '') as author_name,
      nullif(btrim(item->>'author_external_id'), '') as author_external_id,
      case when jsonb_typeof(item->'rating') = 'number' then (item->>'rating')::integer end as rating,
      nullif(btrim(item->>'recommendation_type'), '') as recommendation_type,
      nullif(btrim(item->>'review_text'), '') as review_text,
      case when item->>'published_at' is not null then (item->>'published_at')::timestamptz end as published_at,
      (item->>'received_at')::timestamptz as received_at
    from jsonb_array_elements(coalesce(p_reviews, '[]'::jsonb)) item
  ),
  inserted as (
    insert into public.reviews (
      id, commerce_id, channel_connection_id, channel, external_review_id,
      author_name, author_external_id, rating, recommendation_type, review_text,
      published_at, received_at
    )
    select
      gen_random_uuid()::text, v_conn.commerce_id, v_conn.id, v_conn.channel,
      i.external_review_id, i.author_name, i.author_external_id,
      i.rating, i.recommendation_type, i.review_text, i.published_at, i.received_at
    from incoming i
    where coalesce(i.published_at, i.received_at) > v_conn.connected_at
    on conflict (commerce_id, channel, external_review_id) do nothing
    returning 1
  )
  select count(*) into v_inserted from inserted;

  update public.channel_connections
     set last_sync_at = now(), last_sync_status = 'ok', last_sync_error = null, updated_at = now()
   where id = v_conn.id;
  return v_inserted;
end;
$$;

revoke all on function public.automation_simulated_connections(integer),
  public.automation_store_reviews(text, jsonb, text) from public, anon, authenticated;
grant execute on function public.automation_simulated_connections(integer),
  public.automation_store_reviews(text, jsonb, text) to service_role;

-- FR-11 / 04-02: disabling automation cancels untouched pending AI placeholders (so re-enabling
-- re-checks current criteria) and pauses unleased AI drafts/retries before publication.
create function private.pause_disabled_automation() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.responses
   where commerce_id = new.commerce_id and origin = 'ai'
     and status = 'pending' and body is null and lease_token is null;

  update public.responses
     set next_attempt_at = null, queue_token = null,
         last_error_code = 'automation_disabled', updated_at = now()
   where commerce_id = new.commerce_id and origin = 'ai'
     and status in ('pending', 'ready', 'temporary_failure')
     and lease_token is null and next_attempt_at is not null;
  return new;
end;
$$;
revoke all on function private.pause_disabled_automation() from public;

create trigger automation_configs_disable_pause
  after update of enabled on public.automation_configs
  for each row when (old.enabled is true and new.enabled is false)
  execute function private.pause_disabled_automation();
