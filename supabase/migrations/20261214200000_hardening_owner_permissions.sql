-- FR-01 / FR-02 / FR-03 / FR-13 / D-010 / T-028 / T-029.
-- Hardens default privileges so newly created functions are default-deny until
-- explicitly granted (PostgreSQL ignores per-schema REVOKE of global PUBLIC
-- defaults), provisions all six permission flags as true for the owner, and
-- backfills any existing owner rows created by the previous migration.

alter default privileges
  revoke all on functions from public, anon, authenticated;

create or replace function public.create_commerce(
  p_commerce_name text,
  p_owner_name text
) returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text;
  v_commerce_id text := gen_random_uuid()::text;
  v_member_id text := gen_random_uuid()::text;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  select u.email into v_email
  from auth.users u
  where u.id = v_user_id and u.email_confirmed_at is not null;
  if v_email is null or length(trim(v_email)) = 0 or length(v_email) > 320 then
    raise exception 'Confirmed email required' using errcode = '22023';
  end if;

  if p_commerce_name is null or length(trim(p_commerce_name)) not between 1 and 120
     or p_owner_name is null or length(trim(p_owner_name)) not between 1 and 100 then
    raise exception 'Invalid name' using errcode = '22023';
  end if;

  -- Serialize registrations for the same account, including concurrent calls.
  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text, 0));
  if exists (select 1 from public.members m
             where m.auth_user_id = v_user_id and m.role = 'owner') then
    raise exception 'Commerce already registered' using errcode = '23505';
  end if;

  insert into public.commerces (id, name)
    values (v_commerce_id, trim(p_commerce_name));
  insert into public.members (id, commerce_id, auth_user_id, name, email, role)
    values (v_member_id, v_commerce_id, v_user_id,
            trim(p_owner_name), v_email, 'owner');
  insert into public.member_permissions (
    member_id,
    commerce_id,
    can_view_reviews,
    can_write_responses,
    can_publish_responses,
    can_edit_responses,
    can_delete_responses,
    can_configure_automation,
    granted_by_member_id
  ) values (
    v_member_id,
    v_commerce_id,
    true,
    true,
    true,
    true,
    true,
    true,
    v_member_id
  );
  insert into public.automation_configs (id, commerce_id)
    values (gen_random_uuid()::text, v_commerce_id);
  return v_commerce_id;
end;
$$;

revoke all on function public.create_commerce(text, text) from public, anon;
grant execute on function public.create_commerce(text, text) to authenticated;

-- Backfill existing owners created by 20261214190000_create_commerce.sql
-- without altering manager or staff grants.
update public.member_permissions mp
set
  can_view_reviews = true,
  can_write_responses = true,
  can_publish_responses = true,
  can_edit_responses = true,
  can_delete_responses = true,
  can_configure_automation = true,
  granted_by_member_id = coalesce(mp.granted_by_member_id, m.id),
  updated_at = now()
from public.members m
where mp.member_id = m.id
  and mp.commerce_id = m.commerce_id
  and m.role = 'owner'
  and (
    not mp.can_view_reviews
    or not mp.can_write_responses
    or not mp.can_publish_responses
    or not mp.can_edit_responses
    or not mp.can_delete_responses
    or not mp.can_configure_automation
    or mp.granted_by_member_id is null
  );
