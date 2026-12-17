-- 03-08 · FR-07 / FR-08 / FR-10 / T-011 / T-012.
-- Browser writes go through these RPCs; table writes remain revoked.
create function private.response_actor(p_commerce_id text, p_permission text)
returns text language plpgsql stable security definer set search_path = '' as $$
declare v_member text;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if private.can_access(p_commerce_id, p_permission) is not true then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  select m.id into v_member from public.members m
    join public.commerces c on c.id = m.commerce_id
    where m.commerce_id = p_commerce_id and m.auth_user_id = (select auth.uid())
      and m.status = 'active' and c.status = 'active';
  if v_member is null then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  return v_member;
end $$;
revoke all on function private.response_actor(text,text) from public, anon, authenticated;

create function private.valid_response_body(p_body text)
returns text language plpgsql immutable set search_path = '' as $$
declare v_body text := trim(p_body);
begin
  if v_body is null or length(v_body) = 0 or octet_length(v_body) > 4096 then
    raise exception 'Response must have 1 to 4096 bytes' using errcode = '22023';
  end if;
  return v_body;
end $$;
revoke all on function private.valid_response_body(text) from public, anon, authenticated;

create function public.create_response(p_commerce_id text, p_review_id text, p_body text)
returns public.responses language plpgsql security definer set search_path = '' as $$
declare v_actor text; v_row public.responses;
begin
  v_actor := private.response_actor(p_commerce_id, 'write_responses');
  if not exists (select 1 from public.reviews r where r.id = p_review_id
      and r.commerce_id = p_commerce_id) then
    raise exception 'Review not found' using errcode = 'P0002';
  end if;
  insert into public.responses (id, commerce_id, review_id, channel, body, origin,
      status, author_member_id)
    select gen_random_uuid()::text, p_commerce_id, r.id, r.channel,
      private.valid_response_body(p_body), 'human', 'ready', v_actor
      from public.reviews r where r.id = p_review_id and r.commerce_id = p_commerce_id
    returning * into v_row;
  return v_row;
end $$;

create function public.edit_response(p_commerce_id text, p_response_id text,
    p_expected_version integer, p_body text)
returns public.responses language plpgsql security definer set search_path = '' as $$
declare v_row public.responses;
begin
  perform private.response_actor(p_commerce_id, 'edit_responses');
  select * into v_row from public.responses
    where id = p_response_id and commerce_id = p_commerce_id for update;
  if not found then raise exception 'Response not found' using errcode = 'P0002'; end if;
  if p_expected_version is distinct from v_row.version then
    raise exception 'Response version conflict' using errcode = '40001';
  end if;
  -- D-009: neither simulator exposes a durable edit operation. Do not claim one.
  if v_row.status not in ('pending', 'ready', 'blocked', 'temporary_failure') then
    raise exception 'Channel edit unavailable for this state' using errcode = '0A000';
  end if;
  update public.responses set body = private.valid_response_body(p_body),
      origin = case when origin = 'ai' then 'ai_edited' else origin end,
      status = 'ready', version = version + 1, updated_at = now(), last_error_code = null
    where id = p_response_id returning * into v_row;
  return v_row;
end $$;

create function public.delete_response(p_commerce_id text, p_response_id text,
    p_expected_version integer)
returns public.responses language plpgsql security definer set search_path = '' as $$
declare v_row public.responses;
begin
  perform private.response_actor(p_commerce_id, 'delete_responses');
  select * into v_row from public.responses
    where id = p_response_id and commerce_id = p_commerce_id for update;
  if not found then raise exception 'Response not found' using errcode = 'P0002'; end if;
  if p_expected_version is distinct from v_row.version then
    raise exception 'Response version conflict' using errcode = '40001';
  end if;
  if v_row.status not in ('pending', 'ready', 'blocked', 'temporary_failure') then
    raise exception 'Channel deletion unavailable for this state' using errcode = '0A000';
  end if;
  update public.responses set body = null, status = 'deleted', deleted_at = now(),
      version = version + 1, updated_at = now()
    where id = p_response_id returning * into v_row;
  return v_row;
end $$;

-- Reserve one publication atomically before the Edge Function calls the channel.
create function public.reserve_response_publish(p_commerce_id text,
    p_response_id text, p_expected_version integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_row public.responses; v_result jsonb;
begin
  perform private.response_actor(p_commerce_id, 'publish_responses');
  select * into v_row from public.responses where id = p_response_id
    and commerce_id = p_commerce_id for update;
  if not found then raise exception 'Response not found' using errcode = 'P0002'; end if;
  if p_expected_version is distinct from v_row.version then
    raise exception 'Response version conflict' using errcode = '40001';
  end if;
  if v_row.status <> 'ready' then
    raise exception 'Response is not ready' using errcode = '55000';
  end if;
  select jsonb_build_object('response_id', v_row.id, 'version', v_row.version + 1,
      'body', v_row.body, 'channel', v_row.channel,
      'external_review_id', r.external_review_id,
      'external_account_id', c.external_account_id,
      'connected_at', c.connected_at, 'mode', c.mode,
      'review_text', r.review_text, 'rating', r.rating,
      'recommendation_type', r.recommendation_type,
      'published_at', r.published_at, 'received_at', r.received_at)
    into v_result from public.reviews r
    join public.channel_connections c on c.id = r.channel_connection_id
      and c.commerce_id = r.commerce_id and c.channel = r.channel
    where r.id = v_row.review_id and r.commerce_id = v_row.commerce_id
      and c.status = 'connected' and c.mode = 'simulated';
  if v_result is null then
    raise exception 'Simulated channel unavailable' using errcode = '0A000';
  end if;
  update public.responses set status = 'publishing', version = version + 1,
    updated_at = now() where id = v_row.id;
  return v_result;
end $$;

-- A later authorized request can recover a human response whose Edge invocation
-- ended after reservation. An absent reply in the volatile simulator is not
-- proof that no write happened, so the unique index keeps the review blocked.
create function public.reconcile_response_publish(p_commerce_id text,
    p_response_id text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_row public.responses; v_result jsonb;
begin
  perform private.response_actor(p_commerce_id, 'publish_responses');
  select * into v_row from public.responses where id = p_response_id
    and commerce_id = p_commerce_id for update;
  if not found then raise exception 'Response not found' using errcode = 'P0002'; end if;
  if v_row.origin not in ('human', 'ai_edited') then
    raise exception 'Response is not reconcilable' using errcode = '55000';
  end if;
  -- The confirmation RPC may have committed even when its HTTP response was
  -- lost. Report the durable result without consulting a volatile adapter.
  if v_row.status = 'published' then
    return jsonb_build_object('response_id', v_row.id, 'version', v_row.version,
      'status', 'published');
  end if;
  if v_row.status not in ('publishing', 'uncertain_result') then
    raise exception 'Response is not reconcilable' using errcode = '55000';
  end if;
  if v_row.status = 'publishing' then
    if v_row.updated_at > now() - interval '2 minutes' then
      raise exception 'Publication is still in progress' using errcode = '55000';
    end if;
    update public.responses set status = 'uncertain_result',
      last_error_code = 'confirmation_lost', version = version + 1,
      updated_at = now() where id = v_row.id returning * into v_row;
  end if;
  select jsonb_build_object('response_id', v_row.id, 'version', v_row.version,
      'body', v_row.body, 'channel', v_row.channel,
      'external_review_id', r.external_review_id,
      'external_account_id', c.external_account_id,
      'connected_at', c.connected_at, 'mode', c.mode,
      'review_text', r.review_text, 'rating', r.rating,
      'recommendation_type', r.recommendation_type,
      'published_at', r.published_at, 'received_at', r.received_at)
    into v_result from public.reviews r
    join public.channel_connections c on c.id = r.channel_connection_id
      and c.commerce_id = r.commerce_id and c.channel = r.channel
    where r.id = v_row.review_id and r.commerce_id = v_row.commerce_id
      and c.mode = 'simulated';
  if v_result is null then
    raise exception 'Simulated channel unavailable' using errcode = '0A000';
  end if;
  return v_result;
end $$;

-- Only the server's service role may acknowledge a channel result.
create function public.finish_response_publish(p_response_id text,
    p_reserved_version integer, p_outcome text, p_external_reply_id text default null)
returns public.responses language plpgsql security definer set search_path = '' as $$
declare v_row public.responses;
begin
  -- EXECUTE is granted only to service_role. Do not inspect the legacy
  -- request.jwt.claim.role setting: modern PostgREST exposes claims as JSON.
  if p_outcome not in ('confirmed', 'uncertain', 'failed') or p_outcome is null then
    raise exception 'Invalid outcome' using errcode = '22023';
  end if;
  select * into v_row from public.responses where id = p_response_id for update;
  if not found then raise exception 'Response not found' using errcode = 'P0002'; end if;
  if v_row.status not in ('publishing', 'uncertain_result')
      or (v_row.status = 'uncertain_result' and p_outcome <> 'confirmed')
      or v_row.version <> p_reserved_version then
    raise exception 'Response version conflict' using errcode = '40001';
  end if;
  update public.responses set
    status = case p_outcome when 'confirmed' then 'published'
      when 'uncertain' then 'uncertain_result' else 'temporary_failure' end,
    published_at = case when p_outcome = 'confirmed' then now() else null end,
    external_reply_id = case when p_outcome = 'confirmed' then p_external_reply_id else null end,
    last_error_code = case when p_outcome = 'confirmed' then null else p_outcome end,
    version = version + 1, updated_at = now()
    where id = p_response_id returning * into v_row;
  return v_row;
end $$;

revoke all on function public.create_response(text,text,text),
  public.edit_response(text,text,integer,text), public.delete_response(text,text,integer),
  public.reserve_response_publish(text,text,integer),
  public.reconcile_response_publish(text,text),
  public.finish_response_publish(text,integer,text,text) from public, anon, authenticated, service_role;
grant execute on function public.create_response(text,text,text),
  public.edit_response(text,text,integer,text), public.delete_response(text,text,integer),
  public.reserve_response_publish(text,text,integer),
  public.reconcile_response_publish(text,text) to authenticated;
grant execute on function public.finish_response_publish(text,integer,text,text) to service_role;
