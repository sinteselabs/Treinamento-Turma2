-- 04-05 · D-004 / T-005 / T-022. Local/CI disposable databases only.
begin;
-- A non-UTC session must not shift the computed date.
set local timezone = 'America/Sao_Paulo';

do $$ begin
  if private.retention_expires_at('review', '2026-12-31 23:59:59.999999Z')
       is distinct from '2029-12-31 23:59:59.999999Z'::timestamptz
     or private.retention_expires_at('review', '2027-01-01 00:00Z')
       is distinct from '2030-01-01 00:00Z'::timestamptz
     or private.retention_expires_at('response', '2028-02-29 12:00Z')
       is distinct from '2031-02-28 12:00Z'::timestamptz
     or private.retention_expires_at('unknown', now()) is not null then
    raise exception 'wrong retention date across year boundary or leap day';
  end if;
  if has_function_privilege('authenticated', 'private.expire_retained_data(timestamptz)', 'execute')
     or has_table_privilege('authenticated', 'private.retention_runs', 'select') then
    raise exception 'retention job or log exposed to clients';
  end if;
end $$;

-- The term is a parameter, not code.
update private.retention_policies set retention = interval '1 year' where category = 'response';
do $$ begin
  if private.retention_expires_at('response', '2026-01-01Z')
     is distinct from '2027-01-01Z'::timestamptz then
    raise exception 'retention parameter ignored';
  end if;
end $$;
update private.retention_policies set retention = interval '3 years' where category = 'response';

insert into public.commerces (id, name) values ('c1', 'Um');
insert into public.channel_connections (id, commerce_id, channel) values ('g', 'c1', 'google');
insert into public.reviews
  (id, commerce_id, channel_connection_id, channel, external_review_id,
   author_name, author_external_id, review_text, received_at)
values
  ('old', 'c1', 'g', 'google', 'e1', 'Ana', 'a1', 'Texto', '2023-12-31 23:59:59Z'),
  ('kept', 'c1', 'g', 'google', 'e2', 'Bia', 'b1', 'Texto', '2023-12-31 23:59:59Z'),
  -- #89 review: a channel id equal to the old 'expired:<id>' replacement must not break the job.
  ('new', 'c1', 'g', 'google', 'expired:kept', 'Caio', 'c1', 'Texto', '2024-12-01Z');
insert into public.responses (id, commerce_id, review_id, channel, body, origin, created_at)
values
  ('r_old', 'c1', 'old', 'google', 'Obrigado', 'human', '2023-12-31 23:59:59Z'),
  ('r_kept', 'c1', 'kept', 'google', 'Obrigado', 'human', '2024-06-01Z');

do $$ begin
  if (select retention_expires_at from public.reviews where id = 'old')
       is distinct from '2026-12-31 23:59:59Z'::timestamptz
     or (select retention_expires_at from public.responses where id = 'r_kept')
       is distinct from '2027-06-01Z'::timestamptz then
    raise exception 'insert did not compute retention_expires_at';
  end if;
end $$;

-- Changing a term recomputes rows already stored, and changing it back restores them.
update private.retention_policies set retention = interval '4 years' where category = 'review';
do $$ begin
  if (select retention_expires_at from public.reviews where id = 'new')
       is distinct from '2028-12-01Z'::timestamptz
     or (select retention_expires_at from public.responses where id = 'r_kept')
       is distinct from '2027-06-01Z'::timestamptz then
    raise exception 'term change did not recompute stored rows of its category only';
  end if;
end $$;
update private.retention_policies set retention = interval '3 years' where category = 'review';
do $$ begin
  if (select retention_expires_at from public.reviews where id = 'old')
       is distinct from '2026-12-31 23:59:59Z'::timestamptz then
    raise exception 'term change back did not restore stored rows';
  end if;
end $$;

-- Clock one microsecond before the new year: nothing has expired yet.
do $$
declare run private.retention_runs;
begin
  run := private.expire_retained_data('2026-12-31 23:59:58.999999Z');
  if (run.deleted_responses, run.deleted_reviews, run.anonymized_reviews) <> (0, 0, 0)
     or (select count(*) from public.reviews) <> 3 then
    raise exception 'job removed data before expiry';
  end if;

  run := private.expire_retained_data('2027-01-01 00:00:00Z');
  if (run.deleted_responses, run.deleted_reviews, run.anonymized_reviews) <> (1, 1, 1)
     or exists (select from public.reviews where id = 'old')
     or exists (select from public.responses where id = 'r_old')
     or not exists (select from public.responses where id = 'r_kept')
     or not exists (select from public.reviews where id = 'kept' and author_name is null
                      and author_external_id is null and review_text is null
                      and external_review_id ~ '^expired:[0-9a-f-]{36}$')
     or not exists (select from public.reviews where id = 'new' and author_name = 'Caio'
                      and external_review_id = 'expired:kept') then
    raise exception 'job did not remove only expired data';
  end if;

  -- Re-running counts nothing new; once the response expires the review goes too.
  run := private.expire_retained_data('2027-01-02Z');
  if (run.deleted_responses, run.deleted_reviews, run.anonymized_reviews) <> (0, 0, 0) then
    raise exception 'job recounted already treated rows';
  end if;
  run := private.expire_retained_data('2027-06-01Z');
  if (run.deleted_responses, run.deleted_reviews, run.anonymized_reviews) <> (1, 1, 0)
     or exists (select from public.reviews where id = 'kept') then
    raise exception 'anonymized review not deleted after its last response';
  end if;

  if (select count(*) from private.retention_runs) <> 4 then
    raise exception 'job runs not recorded';
  end if;
end $$;

-- T-022: a source ID may already look like our replacement. With all optional
-- personal fields absent, the old regex treated it as anonymized and kept it.
insert into public.reviews
  (id, commerce_id, channel_connection_id, channel, external_review_id, received_at)
values
  ('pattern', 'c1', 'g', 'google',
   'expired:550e8400-e29b-41d4-a716-446655440000', '2023-12-31Z');
insert into public.responses (id, commerce_id, review_id, channel, body, origin, created_at)
values ('r_pattern', 'c1', 'pattern', 'google', 'Obrigado', 'human', '2025-06-02Z');

do $$
declare
  run private.retention_runs;
  v_replacement text;
begin
  run := private.expire_retained_data('2027-06-02Z');
  select external_review_id into v_replacement from public.reviews where id = 'pattern';
  if run.anonymized_reviews <> 1
     or v_replacement = 'expired:550e8400-e29b-41d4-a716-446655440000'
     or (select retention_anonymized_at from public.reviews where id = 'pattern')
        is distinct from '2027-06-02Z'::timestamptz then
    raise exception 'source ID matching replacement format was retained';
  end if;

  run := private.expire_retained_data('2027-06-03Z');
  if run.anonymized_reviews <> 0
     or (select external_review_id from public.reviews where id = 'pattern') <> v_replacement then
    raise exception 'already anonymized review was rewritten';
  end if;
end $$;
rollback;
