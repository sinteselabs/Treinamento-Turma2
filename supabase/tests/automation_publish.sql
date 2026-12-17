-- 04-02 (1/2) · FR-09 / FR-11 / D-008 / D-009 / T-010. Candidates, pending rows and channel
-- context for the automation. Local/CI disposable databases only. Needs no pgmq.
begin;

create function pg_temp.expect(p_ok boolean, p_message text) returns void language plpgsql as $$
begin
  if p_ok is not true then
    raise exception '%', p_message;
  end if;
end;
$$;

insert into public.commerces (id, name) values ('on', 'Ligado'), ('off', 'Desligado'), ('real', 'Real');
insert into public.channel_connections (id, commerce_id, channel, status, mode, connected_at)
  values ('g-on', 'on', 'google', 'connected', 'simulated', now() - interval '1 day'),
         ('g-off', 'off', 'google', 'connected', 'simulated', now() - interval '1 day'),
         ('g-real', 'real', 'google', 'connected', 'real', now() - interval '1 day');
insert into public.automation_configs (id, commerce_id, enabled, selection_criteria_json)
  values ('a-on', 'on', true, '{"ratings":[5],"recommendation_types":[],"include_without_text":true}'),
         ('a-off', 'off', false, '{}'),
         ('a-real', 'real', true, '{}');
insert into public.reviews (id, commerce_id, channel_connection_id, channel, external_review_id,
                            rating, review_text, received_at)
  values ('v-new', 'on', 'g-on', 'google', 'ext-new', 5, 'Ótimo', now()),
         ('v-done', 'on', 'g-on', 'google', 'ext-done', 5, 'Bom', now()),
         ('v-gone', 'on', 'g-on', 'google', 'ext-gone', 5, 'Bom', now()),
         ('v-off', 'off', 'g-off', 'google', 'ext-off', 5, 'Bom', now()),
         ('v-real', 'real', 'g-real', 'google', 'ext-real', 5, 'Bom', now());
insert into public.responses (id, commerce_id, review_id, channel, origin, status, body, deleted_at)
  values ('s-done', 'on', 'v-done', 'google', 'human', 'ready', 'Oi', null),
         ('s-gone', 'on', 'v-gone', 'google', 'human', 'deleted', null, now());

do $$
begin
  perform pg_temp.expect(not has_function_privilege('anon', 'public.automation_candidate_reviews(integer)', 'execute')
    and not has_function_privilege('authenticated', 'public.automation_create_responses(text[])', 'execute')
    and not has_function_privilege('authenticated', 'public.automation_channel_context(text, uuid)', 'execute')
    and has_function_privilege('service_role', 'public.automation_candidate_reviews(integer)', 'execute')
    and has_function_privilege('service_role', 'public.automation_create_responses(text[])', 'execute')
    and has_function_privilege('service_role', 'public.automation_channel_context(text, uuid)', 'execute'),
    'automation publish functions exposed or unusable');
end;
$$;

-- Only unanswered reviews of an active commerce with the automation on over a simulated channel.
do $$
begin
  perform pg_temp.expect((select array_agg(review_id) from public.automation_candidate_reviews()) = array['v-new'],
    'wrong candidates: ' || (select string_agg(review_id, ',') from public.automation_candidate_reviews()));
  update public.reviews set retention_anonymized_at = now() where id = 'v-new';
  perform pg_temp.expect(not exists (select from public.automation_candidate_reviews()),
    'anonymized review is still a candidate');
  update public.reviews set retention_anonymized_at = null where id = 'v-new';
end;
$$;

-- One pending AI row per review, even when called twice (T-010); unknown ids are ignored.
do $$
begin
  perform pg_temp.expect(public.automation_create_responses(array['v-new', 'nope']) = 1, 'first call must create 1');
  perform pg_temp.expect(public.automation_create_responses(array['v-new']) = 0, 'second call created a duplicate');
  perform pg_temp.expect((select count(*) = 1 and bool_and(origin = 'ai' and status = 'pending' and next_attempt_at is not null)
                            from public.responses where review_id = 'v-new'), 'pending AI row not as expected');
  perform pg_temp.expect(not exists (select from public.automation_candidate_reviews()),
    'answered review is still a candidate');
end;
$$;

-- The channel context needs the current lease and a connected simulated connection.
do $$
declare
  v_token uuid := gen_random_uuid();
  v_ctx jsonb;
begin
  update public.responses set lease_token = v_token, status = 'publishing', body = 'Obrigado',
         next_attempt_at = now() + interval '5 minutes' where review_id = 'v-new';
  v_ctx := public.automation_channel_context((select id from public.responses where review_id = 'v-new'), v_token);
  perform pg_temp.expect(v_ctx->>'external_review_id' = 'ext-new' and v_ctx->>'channel' = 'google'
    and v_ctx->>'commerce_id' = 'on', 'context missing for the lease holder');
  perform pg_temp.expect(public.automation_channel_context((select id from public.responses where review_id = 'v-new'),
                                                           gen_random_uuid()) is null, 'context given to another lease');
  update public.responses set next_attempt_at = now() - interval '1 second' where review_id = 'v-new';
  perform pg_temp.expect(public.automation_channel_context((select id from public.responses where review_id = 'v-new'),
                                                           v_token) is null, 'context given after the lease expired');
  update public.responses set next_attempt_at = now() + interval '5 minutes' where review_id = 'v-new';
  update public.channel_connections set status = 'expired' where id = 'g-on';
  perform pg_temp.expect(public.automation_channel_context((select id from public.responses where review_id = 'v-new'),
                                                           v_token) is null, 'context given for a disconnected channel');
  update public.channel_connections set status = 'connected', mode = 'real' where id = 'g-on';
  perform pg_temp.expect(public.automation_channel_context((select id from public.responses where review_id = 'v-new'),
                                                           v_token) is null, 'context given for a real connection (D-008)');
end;
$$;
rollback;
