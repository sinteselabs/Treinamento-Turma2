-- 04-02 (1/2: eligibility and simulated publication) · FR-09 / FR-11 / D-008 / D-009 / D-011 / T-009 / T-010.
-- Service-role helpers for the automation functions. Eligibility itself stays in TypeScript
-- (isEligible, 03-09); SQL only lists candidates and creates the pending rows.

-- Unanswered reviews of commerces with the automation on, over a connected simulated channel.
-- Reviews already holding any response (even deleted: the owner decided) are left out.
-- ponytail: newest 200 per run; ineligible reviews stay unanswered, so a backlog bigger than
-- that needs a cursor or a SQL pre-filter.
create function public.automation_candidate_reviews(p_limit integer default 200)
returns table (review_id text, rating integer, recommendation_type text, review_text text,
               enabled boolean, selection_criteria_json jsonb)
language sql stable security definer set search_path = '' as $$
  select r.id, r.rating, r.recommendation_type, r.review_text, c.enabled, c.selection_criteria_json
    from public.reviews r
    join public.automation_configs c on c.commerce_id = r.commerce_id and c.enabled
    join public.commerces m on m.id = r.commerce_id and m.status = 'active'
    join public.channel_connections k on k.id = r.channel_connection_id
     and k.commerce_id = r.commerce_id and k.status = 'connected' and k.mode = 'simulated'
   where r.retention_anonymized_at is null
     and not exists (select from public.responses s
                      where s.commerce_id = r.commerce_id and s.review_id = r.id)
   order by r.received_at desc
   limit p_limit
$$;

-- The pending row exists before anything is queued; reconciliation enqueues it (next_attempt_at
-- defaults to now()). Locking the review keeps two schedulers from creating two rows.
create function public.automation_create_responses(p_review_ids text[])
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_review public.reviews;
  v_id text;
  v_count integer := 0;
begin
  foreach v_id in array coalesce(p_review_ids, '{}') loop
    select * into v_review from public.reviews where id = v_id for update;
    if found and not exists (select from public.responses s
                              where s.commerce_id = v_review.commerce_id and s.review_id = v_review.id) then
      insert into public.responses (id, commerce_id, review_id, channel, origin, status)
        values (gen_random_uuid()::text, v_review.commerce_id, v_review.id, v_review.channel, 'ai', 'pending');
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end;
$$;

-- What the simulated channel needs to publish or look up, only for the consumer that holds
-- the current lease. Null when the lease is gone or the connection is not a connected
-- simulated one: nothing is sent then (D-008/D-009).
create function public.automation_channel_context(p_response_id text, p_lease_token uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
      'commerce_id', r.commerce_id, 'response_id', s.id, 'channel', s.channel,
      'external_account_id', k.external_account_id, 'connected_at', k.connected_at,
      'external_review_id', r.external_review_id, 'review_text', r.review_text,
      'rating', r.rating, 'recommendation_type', r.recommendation_type,
      'published_at', r.published_at, 'received_at', r.received_at)
    from public.responses s
    join public.reviews r on r.commerce_id = s.commerce_id and r.id = s.review_id
    join public.channel_connections k on k.id = r.channel_connection_id
     and k.commerce_id = r.commerce_id and k.status = 'connected' and k.mode = 'simulated'
   where s.id = p_response_id and s.origin = 'ai'
     and p_lease_token is not null and s.lease_token = p_lease_token and s.next_attempt_at > now()
$$;

revoke all on function public.automation_candidate_reviews(integer),
  public.automation_create_responses(text[]),
  public.automation_channel_context(text, uuid) from public, anon, authenticated;
grant execute on function public.automation_candidate_reviews(integer),
  public.automation_create_responses(text[]),
  public.automation_channel_context(text, uuid) to service_role;
