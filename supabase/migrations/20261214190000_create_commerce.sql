-- FR-01 / FR-02 / FR-13 / D-010 / T-029.
-- The owner and commerce are provisioned atomically from a confirmed Auth user.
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
  if v_email is null or length(v_email) > 320 then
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
  insert into public.member_permissions (member_id, commerce_id)
    values (v_member_id, v_commerce_id);
  insert into public.automation_configs (id, commerce_id)
    values (gen_random_uuid()::text, v_commerce_id);
  return v_commerce_id;
end;
$$;

revoke all on function public.create_commerce(text, text) from public, anon;
grant execute on function public.create_commerce(text, text) to authenticated;
