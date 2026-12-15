-- FR-01 / FR-02 / FR-13 / T-029. Run only in a disposable database.
begin;
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000011', 'owner@example.test', now()),
  ('00000000-0000-0000-0000-000000000012', 'pending@example.test', null),
  ('00000000-0000-0000-0000-000000000013', 'legacy-owner@example.test', now()),
  ('00000000-0000-0000-0000-000000000014', 'legacy-staff@example.test', now());

-- Backfill check: an owner created before 20261214200000 gets all six flags
-- enabled without altering manager/staff defaults.
insert into public.commerces (id, name) values ('legacy-c1', 'Legado');
insert into public.members (id, commerce_id, auth_user_id, name, email, role) values
  ('legacy-m-owner', 'legacy-c1', '00000000-0000-0000-0000-000000000013', 'Dono Legado', 'legacy-owner@example.test', 'owner'),
  ('legacy-m-staff', 'legacy-c1', '00000000-0000-0000-0000-000000000014', 'Equipe Legado', 'legacy-staff@example.test', 'staff');
insert into public.member_permissions (member_id, commerce_id) values
  ('legacy-m-owner', 'legacy-c1'),
  ('legacy-m-staff', 'legacy-c1');

\ir ../migrations/20261214200000_hardening_owner_permissions.sql

do $$ begin
  if (select count(*) from public.member_permissions
      where member_id = 'legacy-m-owner'
        and can_view_reviews and can_write_responses and can_publish_responses
        and can_edit_responses and can_delete_responses and can_configure_automation
        and granted_by_member_id = 'legacy-m-owner') <> 1 then
    raise exception 'existing owner permissions were not backfilled';
  end if;
  if (select count(*) from public.member_permissions
      where member_id = 'legacy-m-staff'
        and not can_view_reviews and not can_write_responses and not can_publish_responses
        and not can_edit_responses and not can_delete_responses and not can_configure_automation
        and granted_by_member_id is null) <> 1 then
    raise exception 'staff permissions were altered by owner backfill';
  end if;
end $$;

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
