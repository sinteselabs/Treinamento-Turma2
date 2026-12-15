-- 03-02 · FR-03 / FR-04 / FR-12 / UC-01 / T-012 / T-029. Run only in a disposable database.
begin;
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000021', 'owner1@example.test', now()),
  ('00000000-0000-0000-0000-000000000022', 'owner2@example.test', now()),
  ('00000000-0000-0000-0000-000000000023', 'Convidada@Example.test', now()),
  ('00000000-0000-0000-0000-000000000024', 'pendente@example.test', null),
  ('00000000-0000-0000-0000-000000000025', 'gerente@example.test', now()),
  ('00000000-0000-0000-0000-000000000026', 'cancelada@example.test', now());

-- Test helper: runs p_sql as the current role and requires SQLSTATE p_state.
create function private._expect_error(p_sql text, p_state text) returns void
language plpgsql as $$
begin
  execute p_sql;
  raise exception 'expected % but succeeded: %', p_state, p_sql;
exception when others then
  if sqlstate <> p_state then
    raise exception 'expected % got % (%) for: %', p_state, sqlstate, sqlerrm, p_sql;
  end if;
end $$;
grant execute on function private._expect_error(text, text) to authenticated;

do $$ begin
  if has_function_privilege('anon', 'public.invite_member(text,text,text,text)', 'execute')
     or has_function_privilege('anon', 'public.set_member_permission(text,text,boolean)', 'execute')
     or has_function_privilege('anon', 'public.set_member_enabled(text,boolean)', 'execute')
     or has_function_privilege('anon', 'public.accept_invitations()', 'execute') then
    raise exception 'anonymous caller can manage the team';
  end if;
  if has_function_privilege('authenticated', 'private.owner_member_id(text)', 'execute') then
    raise exception 'internal owner check exposed';
  end if;
  if has_table_privilege('authenticated', 'public.members', 'insert,update,delete')
     or has_table_privilege('authenticated', 'public.member_permissions', 'insert,update,delete')
     or has_table_privilege('authenticated', 'private.member_access_events', 'select,insert') then
    raise exception 'team tables writable or audit readable from the browser';
  end if;
end $$;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000022';
select set_config('test.c2', public.create_commerce('Comércio 2', 'Dona 2'), true);
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000021';
select set_config('test.c1', public.create_commerce('Comércio 1', 'Dona 1'), true);

-- FR-03 / FR-12: the owner invites; a new member starts without any grant.
do $$ declare
  v_c1 text := current_setting('test.c1');
  v_id text;
begin
  v_id := public.invite_member(v_c1, ' Convidada ', '  CONVIDADA@example.TEST ', 'staff');
  perform set_config('test.staff', v_id, true);
  perform set_config('test.manager',
    public.invite_member(v_c1, 'Gerente', 'gerente@example.test', 'manager'), true);
  perform set_config('test.pending',
    public.invite_member(v_c1, 'Pendente', 'pendente@example.test', 'staff'), true);
  if (select count(*) from public.members where id = v_id and status = 'invited'
      and email = 'convidada@example.test' and name = 'Convidada' and auth_user_id is null) <> 1
     or (select count(*) from public.member_permissions where member_id = v_id
         and not (can_view_reviews or can_write_responses or can_publish_responses
                  or can_edit_responses or can_delete_responses or can_configure_automation))
        <> 1 then
    raise exception 'invited member not created without grants';
  end if;
  perform private._expect_error(format(
    'select public.invite_member(%L, %L, %L, %L)', v_c1, 'Outra', 'convidada@EXAMPLE.test', 'staff'),
    '23505');
  perform private._expect_error(format(
    'select public.invite_member(%L, %L, %L, %L)', v_c1, 'Dono', 'x@example.test', 'owner'), '22023');
  perform private._expect_error(format(
    'select public.invite_member(%L, %L, %L, %L)', v_c1, 'Sem email', 'sem-arroba', 'staff'), '22023');
  perform private._expect_error(format(
    'select public.invite_member(%L, null, %L, %L)', v_c1, 'y@example.test', 'staff'), '22023');
end $$;

-- FR-02 / UC-01: another owner cannot see or manage this team, even with valid IDs.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000022';
do $$ begin
  perform private._expect_error(format('select public.invite_member(%L, %L, %L, %L)',
    current_setting('test.c1'), 'Intrusa', 'intrusa@example.test', 'staff'), '42501');
  perform private._expect_error(format('select public.set_member_permission(%L, %L, true)',
    current_setting('test.staff'), 'view_reviews'), '42501');
  perform private._expect_error(format('select public.set_member_enabled(%L, false)',
    current_setting('test.staff')), '42501');
  perform private._expect_error(
    'select public.set_member_permission(''missing'', ''view_reviews'', true)', '42501');
  if (select count(*) from public.members where commerce_id = current_setting('test.c1')) <> 0 then
    raise exception 'other owner reads the team';
  end if;
end $$;

-- Invitations are only accepted from a confirmed e-mail.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000024';
do $$ begin
  perform private._expect_error('select public.accept_invitations()', '22023');
end $$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000023';
do $$ begin
  if (select array_agg(c) from public.accept_invitations() c) <> array[current_setting('test.c1')] then
    raise exception 'invitation not accepted';
  end if;
  if exists (select 1 from public.accept_invitations()) then
    raise exception 'invitation accepted twice';
  end if;
  if not private.can_access(current_setting('test.c1'))
     or exists (select 1 from unnest(array['view_reviews','write_responses','publish_responses',
       'edit_responses','delete_responses','configure_automation']) a
       where private.can_access(current_setting('test.c1'), a)) then
    raise exception 'accepted member has wrong access';
  end if;
  -- FR-04: staff cannot manage access, not even its own.
  perform private._expect_error(format('select public.set_member_permission(%L, %L, true)',
    current_setting('test.staff'), 'view_reviews'), '42501');
  perform private._expect_error(format('select public.invite_member(%L, %L, %L, %L)',
    current_setting('test.c1'), 'Mais', 'mais@example.test', 'staff'), '42501');
end $$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000025';
do $$ begin
  perform public.accept_invitations();
  perform private._expect_error(format('select public.set_member_permission(%L, %L, true)',
    current_setting('test.staff'), 'publish_responses'), '42501');
  perform private._expect_error(format('select public.set_member_enabled(%L, false)',
    current_setting('test.staff')), '42501');
end $$;

-- FR-03: each of the six permissions is granted and revoked separately.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000021';
do $$ declare
  v_action text;
  v_other text;
begin
  foreach v_action in array array['view_reviews','write_responses','publish_responses',
    'edit_responses','delete_responses','configure_automation'] loop
    perform public.set_member_permission(current_setting('test.staff'), v_action, true);
    perform public.set_member_permission(current_setting('test.staff'), v_action, true);
    perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000023', true);
    foreach v_other in array array['view_reviews','write_responses','publish_responses',
      'edit_responses','delete_responses','configure_automation'] loop
      if private.can_access(current_setting('test.c1'), v_other) <> (v_other = v_action) then
        raise exception 'grant of % leaked or missed %', v_action, v_other;
      end if;
    end loop;
    perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000021', true);
    perform public.set_member_permission(current_setting('test.staff'), v_action, false);
  end loop;
  perform private._expect_error(format('select public.set_member_permission(%L, %L, true)',
    current_setting('test.staff'), 'admin'), '22023');
  perform private._expect_error(format('select public.set_member_permission(%L, %L, null)',
    current_setting('test.staff'), 'view_reviews'), '22023');
  perform private._expect_error(format('select public.set_member_permission(%L, %L, false)',
    (select id from public.members where commerce_id = current_setting('test.c1')
     and role = 'owner'), 'view_reviews'), '22023');
  perform private._expect_error(format('select public.set_member_enabled(%L, false)',
    (select id from public.members where commerce_id = current_setting('test.c1')
     and role = 'owner')), '22023');
  perform private._expect_error(format('select public.set_member_enabled(%L, null)',
    current_setting('test.staff')), '22023');
  -- A new address of someone already in the team does not create a second link.
  perform public.invite_member(current_setting('test.c1'), 'Mesma', 'nova@example.test', 'staff');
  perform set_config('test.cancelled',
    public.invite_member(current_setting('test.c1'), 'Cancelada', 'cancelada@example.test', 'staff'),
    true);
  perform public.set_member_enabled(current_setting('test.cancelled'), false);

  -- Disabling removes access at once; enabling restores the same grants.
  perform public.set_member_permission(current_setting('test.staff'), 'view_reviews', true);
  perform public.set_member_enabled(current_setting('test.staff'), false);
  perform public.set_member_enabled(current_setting('test.staff'), false);
  perform public.set_member_enabled(current_setting('test.pending'), false);
  reset role;
  update auth.users set email = 'nova@example.test'
   where id = '00000000-0000-0000-0000-000000000023';
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000023', true);
  if private.can_access(current_setting('test.c1')) then
    raise exception 'disabled member kept access';
  end if;
  if exists (select 1 from public.accept_invitations()) then
    raise exception 'member linked twice or reactivated by invitation';
  end if;
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000026', true);
  if exists (select 1 from public.accept_invitations()) then
    raise exception 'cancelled invitation accepted';
  end if;
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000021', true);
  perform public.set_member_enabled(current_setting('test.staff'), true);
  perform public.set_member_enabled(current_setting('test.staff'), true);
  perform public.set_member_enabled(current_setting('test.pending'), true);
  if (select status from public.members where id = current_setting('test.pending')) <> 'invited'
     or (select status from public.members where id = current_setting('test.staff')) <> 'active' then
    raise exception 'enable restored wrong status';
  end if;
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000023', true);
  if not private.can_access(current_setting('test.c1'), 'view_reviews') then
    raise exception 'enabled member lost its grants';
  end if;
end $$;

-- A disabled owner can no longer manage the team.
reset role;
update public.members set status = 'disabled'
 where commerce_id = current_setting('test.c1') and role = 'owner';
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000021';
do $$ begin
  perform private._expect_error(format('select public.invite_member(%L, %L, %L, %L)',
    current_setting('test.c1'), 'Tarde', 'tarde@example.test', 'staff'), '42501');
end $$;

-- Each effective change of access is audited once, with action, permission and
-- actor, without e-mail or names; repeated calls add nothing.
reset role;
do $$ begin
  if (select string_agg(k || '=' || n, ',' order by k collate "C") from (
        select e.action || ':' || coalesce(e.permission, '-') || ':' ||
               case when e.actor_member_id = o.id then 'owner'
                    when e.actor_member_id = e.target_member_id then 'self' else '?' end k,
               count(*) n
        from private.member_access_events e
        join public.members o on o.commerce_id = e.commerce_id and o.role = 'owner'
        where e.commerce_id = current_setting('test.c1') group by 1) s)
     is distinct from 'accepted:-:self=2,disabled:-:owner=3,enabled:-:owner=2,invited:-:owner=5,permission_granted:configure_automation:owner=1,permission_granted:delete_responses:owner=1,permission_granted:edit_responses:owner=1,permission_granted:publish_responses:owner=1,permission_granted:view_reviews:owner=2,permission_granted:write_responses:owner=1,permission_revoked:configure_automation:owner=1,permission_revoked:delete_responses:owner=1,permission_revoked:edit_responses:owner=1,permission_revoked:publish_responses:owner=1,permission_revoked:view_reviews:owner=1,permission_revoked:write_responses:owner=1'
     or exists (select 1 from private.member_access_events
                where commerce_id = current_setting('test.c2'))
     or (select granted_by_member_id from public.member_permissions
         where member_id = current_setting('test.staff'))
        is distinct from (select id from public.members
                          where commerce_id = current_setting('test.c1') and role = 'owner')
  then
    raise exception 'access changes not audited exactly';
  end if;
end $$;
rollback;
