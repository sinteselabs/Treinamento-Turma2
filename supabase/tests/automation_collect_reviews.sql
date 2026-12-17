-- 04-02 (2/2) · FR-02 / FR-09 / FR-11 / D-008 / T-007 / T-010.
-- Synthetic review ingestion RPCs and disabling pause trigger. Disposable PostgreSQL only.
begin;

create function pg_temp.expect(p_ok boolean, p_message text) returns void language plpgsql as $$
begin
  if p_ok is not true then
    raise exception '%', p_message;
  end if;
end;
$$;

insert into public.commerces (id, name, status)
  values ('act', 'Ativo', 'active'), ('cls', 'Encerrado', 'closed');

insert into public.channel_connections (id, commerce_id, channel, status, mode, connected_at, last_sync_at)
  values ('g-act', 'act', 'google',   'connected',    'simulated', '2026-12-17T00:00:00Z', null),
         ('f-act', 'act', 'facebook', 'connected',    'simulated', '2026-12-17T00:00:00Z', '2026-12-17T01:00:00Z'),
         ('g-real','cls', 'google',   'connected',    'simulated', '2026-12-17T00:00:00Z', null),
         ('f-off', 'cls', 'facebook', 'disconnected', 'simulated', '2026-12-17T00:00:00Z', null);

-- Privileges: service_role only (T-029).
do $$
begin
  perform pg_temp.expect(
    not has_function_privilege('anon', 'public.automation_simulated_connections(integer)', 'execute')
    and not has_function_privilege('authenticated', 'public.automation_simulated_connections(integer)', 'execute')
    and not has_function_privilege('authenticated', 'public.automation_store_reviews(text, jsonb, text)', 'execute')
    and has_function_privilege('service_role', 'public.automation_simulated_connections(integer)', 'execute')
    and has_function_privilege('service_role', 'public.automation_store_reviews(text, jsonb, text)', 'execute'),
    'review collection RPCs exposed or missing for service_role');
end;
$$;

-- Unsynced active simulated connections come first; closed or disconnected ones are excluded.
do $$
begin
  perform pg_temp.expect(
    (select array_agg(connection_id) from public.automation_simulated_connections(10)) = array['g-act', 'f-act'],
    'unexpected simulated connections list');
end;
$$;

-- Post-activation reviews are stored with synthetic origin and retention expiry; pre-activation and duplicates are skipped.
do $$
declare
  v_payload jsonb := '[
    {"external_review_id":"google-sim-001","author_name":"Cliente A","author_external_id":null,"rating":5,"recommendation_type":null,"review_text":"Excelente!","published_at":"2026-12-17T00:00:01Z","received_at":"2026-12-17T00:00:01.500Z"},
    {"external_review_id":"google-sim-old","author_name":"Antigo","author_external_id":null,"rating":4,"recommendation_type":null,"review_text":"Antes","published_at":"2026-12-16T23:59:59Z","received_at":"2026-12-17T00:00:02Z"}
  ]'::jsonb;
begin
  perform pg_temp.expect(public.automation_store_reviews('g-act', v_payload, null) = 1, 'must insert 1 post-activation review');
  perform pg_temp.expect(public.automation_store_reviews('g-act', v_payload, null) = 0, 'second call must deduplicate');
  perform pg_temp.expect(
    (select count(*) = 1 and bool_and(origin = 'synthetic' and retention_expires_at is not null)
       from public.reviews where commerce_id = 'act' and channel = 'google'),
    'stored review missing synthetic origin or retention_expires_at');
  perform pg_temp.expect(
    (select last_sync_status = 'ok' and last_sync_error is null and last_sync_at is not null
       from public.channel_connections where id = 'g-act'),
    'connection sync metadata not updated on success');
end;
$$;

-- Recording a sync error updates last_sync_status/last_sync_error without writing reviews.
do $$
begin
  perform pg_temp.expect(public.automation_store_reviews('f-act', '[]'::jsonb, 'rate_limited') = 0, 'error call must insert 0');
  perform pg_temp.expect(
    (select last_sync_status = 'error' and last_sync_error = 'rate_limited'
       from public.channel_connections where id = 'f-act'),
    'sync error not recorded');
end;
$$;

-- Disabling automation removes untouched pending AI placeholders and pauses unleased AI drafts.
insert into public.automation_configs (id, commerce_id, enabled, selection_criteria_json)
  values ('cfg-act', 'act', true, '{"ratings":[5],"recommendation_types":["positive"],"include_without_text":true}');
insert into public.reviews (id, commerce_id, channel_connection_id, channel, external_review_id, rating, review_text, received_at)
  values ('r-pend', 'act', 'g-act', 'google', 'ext-pend', 5, 'Bom', now()),
         ('r-rdy',  'act', 'g-act', 'google', 'ext-rdy',  5, 'Bom', now()),
         ('r-hum',  'act', 'g-act', 'google', 'ext-hum',  5, 'Bom', now());
insert into public.responses (id, commerce_id, review_id, channel, origin, status, body, next_attempt_at, queue_token)
  values ('s-pend', 'act', 'r-pend', 'google', 'ai',    'pending', null,  now(), gen_random_uuid()),
         ('s-rdy',  'act', 'r-rdy',  'google', 'ai',    'ready',   'Olá', now(), gen_random_uuid()),
         ('s-hum',  'act', 'r-hum',  'google', 'human', 'ready',   'Oi',  null,  null);

update public.automation_configs set enabled = false where id = 'cfg-act';

do $$
begin
  perform pg_temp.expect(not exists (select from public.responses where id = 's-pend'),
    'untouched pending AI placeholder should be removed on disable');
  perform pg_temp.expect(
    (select status = 'ready' and next_attempt_at is null and queue_token is null and last_error_code = 'automation_disabled'
       from public.responses where id = 's-rdy'),
    'ready AI draft should be paused on disable');
  perform pg_temp.expect(
    (select status = 'ready' and body = 'Oi' from public.responses where id = 's-hum'),
    'human draft must remain untouched');
end;
$$;

rollback;
