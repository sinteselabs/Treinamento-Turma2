-- 04-05 · D-004 / T-022: do not infer anonymization from a channel-supplied ID.
-- Rows processed before this migration have no marker. Processing them once more
-- replaces any remaining source ID; later runs leave their replacement stable.
alter table public.reviews add column retention_anonymized_at timestamptz;

create or replace function private.expire_retained_data(p_now timestamptz default now())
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
       set author_name = null, author_external_id = null, review_text = null,
           external_review_id = 'expired:' || gen_random_uuid(),
           retention_anonymized_at = p_now, updated_at = p_now
     where retention_expires_at <= p_now and retention_anonymized_at is null
    returning 1
  ) select count(*) into run.anonymized_reviews from cleared;

  insert into private.retention_runs
    (ran_at, deleted_responses, deleted_reviews, anonymized_reviews)
  values (p_now, run.deleted_responses, run.deleted_reviews, run.anonymized_reviews)
  returning * into run;
  return run;
end;
$$;
