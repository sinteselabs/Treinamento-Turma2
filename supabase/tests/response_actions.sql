-- 03-08 · T-011 / T-012. Disposable PostgreSQL only.
begin;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-000000000081'),
  ('00000000-0000-0000-0000-000000000082'),
  ('00000000-0000-0000-0000-000000000083');
insert into public.commerces (id, name) values ('c81','One'), ('c82','Two');
insert into public.members (id, commerce_id, auth_user_id, name, email, role) values
  ('m81','c81','00000000-0000-0000-0000-000000000081','Owner','o81@example.test','owner'),
  ('m82','c82','00000000-0000-0000-0000-000000000082','Owner','o82@example.test','owner'),
  ('m83','c81','00000000-0000-0000-0000-000000000083','Staff','s83@example.test','staff');
insert into public.member_permissions (member_id,commerce_id,can_view_reviews)
  values ('m81','c81',true),('m82','c82',true),('m83','c81',true);
insert into public.channel_connections (id,commerce_id,channel,mode,status,external_account_id,connected_at)
  values ('cc81','c81','google','simulated','connected','account-synthetic-google','2026-01-01'),
         ('cc82','c82','facebook','simulated','connected','page-synthetic-001','2026-01-01');
insert into public.reviews (id,commerce_id,channel_connection_id,channel,external_review_id,received_at)
  values ('r81','c81','cc81','google','google-sim-001','2026-01-10'),
         ('r82','c82','cc82','facebook','meta-fb-positive-001','2026-05-10'),
         ('r83','c81','cc81','google','google-sim-002','2026-02-11'),
         ('r84','c81','cc81','google','google-sim-003','2026-03-12');

create function private.expect_response_error(p_sql text, p_state text) returns void
language plpgsql as $$
begin
  execute p_sql;
  raise exception 'expected % but succeeded', p_state;
exception when others then
  if sqlstate <> p_state then
    raise exception 'expected %, got %: %', p_state, sqlstate, sqlerrm;
  end if;
end $$;
grant execute on function private.expect_response_error(text,text) to authenticated;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000083';
select private.expect_response_error('select public.create_response(''c81'',''r81'',''A'')','42501');
select private.expect_response_error('select public.create_response(''c82'',''r82'',''A'')','42501');
select private.expect_response_error('select public.finish_response_publish(''x'',1,''confirmed'')','42501');
set local role postgres;
update public.member_permissions set can_write_responses = true where member_id = 'm83';
set local role authenticated;
select set_config('test.resp81', (public.create_response('c81','r81',' Initial ')).id, true);
select private.expect_response_error(format('select public.edit_response(''c81'',%L,1,''Edit'')',current_setting('test.resp81')),'42501');
select private.expect_response_error(format('select public.delete_response(''c81'',%L,1)',current_setting('test.resp81')),'42501');
select private.expect_response_error(format('select public.reserve_response_publish(''c81'',%L,1)',current_setting('test.resp81')),'42501');
select private.expect_response_error(format('select public.reconcile_response_publish(''c81'',%L)',current_setting('test.resp81')),'42501');
set local role postgres;
update public.member_permissions set can_edit_responses = true where member_id = 'm83';
set local role authenticated;
select public.edit_response('c81',current_setting('test.resp81'),1,'Edited');
select private.expect_response_error(format('select public.edit_response(''c81'',%L,1,''Stale'')',current_setting('test.resp81')),'40001');
do $$ begin
  if (select body from public.responses where id = current_setting('test.resp81')) <> 'Edited' then
    raise exception 'T-011: stale edit replaced current text';
  end if;
end $$;
select private.expect_response_error(format('select public.delete_response(''c81'',%L,2)',current_setting('test.resp81')),'42501');
set local role postgres;
update public.member_permissions set can_publish_responses = true where member_id = 'm83';
set local role authenticated;
select set_config('test.reservation',public.reserve_response_publish('c81',current_setting('test.resp81'),2)::text,true);
select private.expect_response_error(format('select public.reserve_response_publish(''c81'',%L,2)',current_setting('test.resp81')),'40001');
select private.expect_response_error(format('select public.edit_response(''c81'',%L,3,''Oops'')',current_setting('test.resp81')),'0A000');
set local role service_role;
select public.finish_response_publish(current_setting('test.resp81'),3,'uncertain');
do $$ begin
  if (select status from public.responses where id = current_setting('test.resp81')) <> 'uncertain_result' then
    raise exception 'uncertain channel outcome was marked published';
  end if;
end $$;
set local role postgres;
update public.member_permissions set can_delete_responses = true where member_id = 'm83';
set local role authenticated;
select private.expect_response_error(format('select public.delete_response(''c81'',%L,4)',current_setting('test.resp81')),'0A000');
select set_config('test.delete81',(public.create_response('c81','r81','Delete me')).id,true);
select public.delete_response('c81',current_setting('test.delete81'),1);
do $$ begin
  if (select status <> 'deleted' or body is not null from public.responses where id = current_setting('test.delete81')) is not false then
    raise exception 'draft was not deleted';
  end if;
end $$;
select private.expect_response_error(format('select public.create_response(''c82'',''r82'',''Cross'')'),'42501');
select private.expect_response_error(format('select public.edit_response(''c82'',%L,1,''Cross'')',current_setting('test.delete81')),'42501');
select private.expect_response_error(format('select public.delete_response(''c82'',%L,1)',current_setting('test.delete81')),'42501');
select private.expect_response_error(format('select public.reserve_response_publish(''c82'',%L,1)',current_setting('test.delete81')),'42501');
set local role postgres;
update public.member_permissions set can_publish_responses = false where member_id = 'm83';
set local role authenticated;
select set_config('test.ready81',(public.create_response('c81','r83','Ready')).id,true);
select private.expect_response_error(format('select public.reserve_response_publish(''c81'',%L,1)',current_setting('test.ready81')),'42501');
set local role postgres;
update public.member_permissions set can_publish_responses = true where member_id = 'm83';
set local role authenticated;
select public.reserve_response_publish('c81',current_setting('test.ready81'),1);
set local role service_role;
select public.finish_response_publish(current_setting('test.ready81'),2,'confirmed');
set local role postgres;
do $$ begin
  if (select status <> 'published' or published_at is null from public.responses
      where id = current_setting('test.ready81')) is not false then
    raise exception 'confirmed channel result was not published';
  end if;
end $$;

-- Human publication with a lost confirmation can be inspected after its lease
-- expires, but cannot be sent again while the simulator result is unknown.
set local role authenticated;
select set_config('test.recover81',(public.create_response('c81','r84','Recover')).id,true);
select public.reserve_response_publish('c81',current_setting('test.recover81'),1);
select private.expect_response_error(format('select public.reconcile_response_publish(''c81'',%L)',current_setting('test.recover81')),'55000');
set local role postgres;
update public.responses set updated_at = now() - interval '3 minutes'
  where id = current_setting('test.recover81');
set local role authenticated;
select public.reconcile_response_publish('c81',current_setting('test.recover81'));
select private.expect_response_error(format('select public.reserve_response_publish(''c81'',%L,3)',current_setting('test.recover81')),'55000');
set local role service_role;
select public.finish_response_publish(current_setting('test.recover81'),3,'confirmed');
set local role postgres;
do $$ begin
  if (select status <> 'published' or version <> 4 from public.responses
      where id = current_setting('test.recover81')) is not false then
    raise exception 'human reconciliation did not record confirmation';
  end if;
end $$;
set local role authenticated;
do $$ begin
  if public.reconcile_response_publish('c81',current_setting('test.recover81'))
      ->> 'status' <> 'published' then
    raise exception 'lost HTTP acknowledgement did not return durable published status';
  end if;
end $$;
rollback;
