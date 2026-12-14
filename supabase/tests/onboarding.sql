-- FR-01 / FR-02 / FR-13 / T-029. Run only in a disposable database.
begin;
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000011', 'owner@example.test', now()),
  ('00000000-0000-0000-0000-000000000012', 'pending@example.test', null);

create function private._smoke_internal_helper() returns integer language sql as $$
  select 1
$$;

do $$ begin
  if has_function_privilege('anon', 'public.create_commerce(text,text)', 'execute') then
    raise exception 'anonymous caller can register commerce';
  end if;
  if has_function_privilege('anon', 'private._smoke_internal_helper()', 'execute')
     or has_function_privilege('authenticated', 'private._smoke_internal_helper()', 'execute') then
    raise exception 'new private helper leaked execute privilege';
  end if;
end $$;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000012';
do $$ begin
  begin
    perform public.create_commerce('Unverified', 'Pending');
    raise exception 'unconfirmed email was accepted';
  exception when sqlstate '22023' then null;
  end;
end $$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';
do $$ declare
  v_id text;
begin
  v_id := public.create_commerce('  Loja Exemplo  ', '  Proprietário  ');
  if (select name from public.commerces where id = v_id) <> 'Loja Exemplo'
     or (select count(*) from public.members where commerce_id = v_id
         and auth_user_id = auth.uid() and role = 'owner') <> 1
     or (select count(*) from public.member_permissions where commerce_id = v_id
         and can_view_reviews and can_write_responses and can_publish_responses
         and can_edit_responses and can_delete_responses and can_configure_automation
         and granted_by_member_id is not null) <> 1
     or (select count(*) from public.automation_configs where commerce_id = v_id
         and enabled = false) <> 1 then
    raise exception 'commerce provisioning incomplete';
  end if;
  begin
    perform public.create_commerce('Again', 'Owner');
    raise exception 'second commerce was accepted';
  exception when unique_violation then null;
  end;
end $$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000012';
do $$ begin
  if (select count(*) from public.commerces) <> 0 then
    raise exception 'other account sees registered commerce';
  end if;
end $$;
rollback;
