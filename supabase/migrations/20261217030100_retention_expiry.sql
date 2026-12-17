-- 04-05 · D-004 / D-010 / D-011 / T-005 / T-022.
-- Retention per category is a parameter (row in private.retention_policies), not code:
-- the exact term still depends on Erick and legal review (D-004).
create table private.retention_policies (
  category text primary key check (category in ('review', 'response')),
  retention interval not null check (retention > interval '0'),
  updated_at timestamptz not null default now()
);
insert into private.retention_policies (category, retention)
values ('review', interval '3 years'), ('response', interval '3 years');

-- Counts only: no ids, text or author data (D-004).
create table private.retention_runs (
  id bigint generated always as identity primary key,
  ran_at timestamptz not null,
  deleted_responses integer not null,
  deleted_reviews integer not null,
  anonymized_reviews integer not null
);
revoke all on private.retention_policies, private.retention_runs from public;

-- UTC keeps "+ 3 years" independent of the session time zone.
create function private.retention_expires_at(p_category text, p_from timestamptz)
returns timestamptz
language sql stable security definer
set search_path = '' set timezone = 'UTC'
as $$
  select p_from + p.retention from private.retention_policies p where p.category = p_category
$$;

-- Reviews count from received_at, responses from created_at.
create function private.set_retention_expires_at()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.retention_expires_at is null then
    -- Separate branches: PL/pgSQL resolves new.<column> per row type, and responses
    -- have no received_at.
    if tg_argv[0] = 'review' then
      new.retention_expires_at := private.retention_expires_at('review', new.received_at);
    else
      new.retention_expires_at := private.retention_expires_at('response', new.created_at);
    end if;
  end if;
  return new;
end;
$$;

create trigger reviews_set_retention_expires_at
  before insert on public.reviews
  for each row execute function private.set_retention_expires_at('review');
create trigger responses_set_retention_expires_at
  before insert on public.responses
  for each row execute function private.set_retention_expires_at('response');

update public.reviews
   set retention_expires_at = private.retention_expires_at('review', received_at)
 where retention_expires_at is null;

-- Changing a term recomputes the rows already stored for that category (#89 review).
create function private.recompute_retention_expires_at()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.category = 'review' then
    update public.reviews
       set retention_expires_at = private.retention_expires_at('review', received_at);
  else
    update public.responses
       set retention_expires_at = private.retention_expires_at('response', created_at);
  end if;
  return new;
end;
$$;
create trigger retention_policies_recompute
  after update of retention on private.retention_policies
  for each row when (old.retention is distinct from new.retention)
  execute function private.recompute_retention_expires_at();
update public.responses
   set retention_expires_at = private.retention_expires_at('response', created_at)
 where retention_expires_at is null;

-- Expired responses are deleted first. An expired review is deleted when no response
-- still references it; otherwise its author data and text are cleared and the row goes
-- once the last response expires. Published replies on Google/Facebook stay (04-03).
-- p_now exists so tests can control the clock.
create function private.expire_retained_data(p_now timestamptz default now())
returns private.retention_runs
language plpgsql security definer
set search_path = ''
as $$
declare
  run private.retention_runs;
begin
  with gone as (
    delete from public.responses where retention_expires_at <= p_now returning 1
  ) select count(*) into run.deleted_responses from gone;

  with gone as (
    delete from public.reviews r
     where r.retention_expires_at <= p_now
       and not exists (select from public.responses s
                        where s.commerce_id = r.commerce_id and s.review_id = r.id)
    returning 1
  ) select count(*) into run.deleted_reviews from gone;

  with cleared as (
    update public.reviews
       -- The channel id could locate the review and its author at the source (#89 review):
       -- replaced by an irreversible value that keeps the unique key and the response link.
       -- A random UUID, not the row id: the channel may send any text, even 'expired:<id>'.
       set author_name = null, author_external_id = null, review_text = null,
           external_review_id = 'expired:' || gen_random_uuid(),
           updated_at = p_now
     where retention_expires_at <= p_now
       and (author_name is not null or author_external_id is not null
            or review_text is not null
            or external_review_id !~ '^expired:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
    returning 1
  ) select count(*) into run.anonymized_reviews from cleared;

  insert into private.retention_runs
    (ran_at, deleted_responses, deleted_reviews, anonymized_reviews)
  values (p_now, run.deleted_responses, run.deleted_reviews, run.anonymized_reviews)
  returning * into run;
  return run;
end;
$$;
revoke all on function private.retention_expires_at(text, timestamptz),
  private.set_retention_expires_at(), private.recompute_retention_expires_at(), private.expire_retained_data(timestamptz) from public;

-- Supabase Cron (pg_cron) is available on the hosted project but not in the plain
-- PostgreSQL used by CI; schedule only where the extension exists.
do $$
begin
  if exists (select from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.schedule('retention-expiry', '17 6 * * *',
                          'select private.expire_retained_data()');
  end if;
end;
$$;
