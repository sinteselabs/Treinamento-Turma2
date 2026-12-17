-- 02-01 / 02-03 · T-007 / T-029. Local/CI disposable databases only.
begin;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-000000000031'),
  ('00000000-0000-0000-0000-000000000032'),
  ('00000000-0000-0000-0000-000000000033');
insert into public.commerces (id, name) values ('c1', 'Um'), ('c2', 'Dois');
insert into public.members (id, commerce_id, auth_user_id, name, email, role) values
  ('m1','c1','00000000-0000-0000-0000-000000000031','Um','one@example.test','owner'),
  ('m2','c2','00000000-0000-0000-0000-000000000032','Dois','two@example.test','owner'),
  ('m3','c1','00000000-0000-0000-0000-000000000033','Três','three@example.test','manager');

insert into public.channel_connections (id, commerce_id, channel, mode, status)
  values ('other', 'c2', 'google', 'real', 'connected');

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000031';
do $$ begin
  if has_function_privilege('anon', 'public.list_channel_connections(text)', 'execute')
     or has_any_column_privilege(current_user, 'public.channel_connections', 'select') then
    raise exception 'unexpected anonymous or direct access';
  end if;

  if (select array_agg(channel) from public.list_channel_connections('c1'))
      is distinct from array['google','facebook']
     or exists (select from public.list_channel_connections('c1') c
       where jsonb_strip_nulls(to_jsonb(c)) <> jsonb_build_object(
         'channel', c.channel, 'status', 'disconnected', 'mode', 'simulated')) then
    raise exception 'empty channels missing or leaked from another commerce';
  end if;
end $$;

reset role;
insert into public.channel_connections
  (id, commerce_id, channel, status, external_account_name, connected_at, token_expires_at,
   last_sync_at, last_sync_status, last_sync_error, credential_ref)
values ('g', 'c1', 'google', 'expired', 'Conta', '2026-12-01 00:00:00.000001Z',
        '2026-12-10 00:00Z', '2026-12-08 00:00Z', 'ok', 'sensitive', 'private');

do $$ begin
  begin
    update public.channel_connections set mode = 'expired' where id = 'g';
    raise exception 'invalid mode accepted';
  exception when check_violation then null;
  end;
  begin
    update public.channel_connections set mode = null where id = 'g';
    raise exception 'null mode accepted';
  exception when not_null_violation then null;
  end;
end $$;

set local role authenticated;
do $$ begin
  if (select to_jsonb(c) from public.list_channel_connections('c1') c where channel = 'google')
    is distinct from jsonb_build_object(
      'channel','google', 'mode','simulated', 'status','expired', 'external_account_name','Conta',
      'connected_at','2026-12-01 00:00:00.000001Z'::timestamptz,
      'token_expires_at','2026-12-10 00:00Z'::timestamptz,
      'last_sync_at','2026-12-08 00:00Z'::timestamptz,
      'last_sync_status','ok', 'error_code','token_expired')
    or not exists (select from public.list_channel_connections('c1')
                   where channel = 'facebook' and status = 'disconnected') then
    raise exception 'unsafe or incorrect owner projection';
  end if;
end $$;

reset role;
insert into public.channel_connections
  (id, commerce_id, channel, mode, status, last_sync_status, last_sync_error)
values ('f', 'c1', 'facebook', 'real', 'connected', 'error', 'rate_limited');
update public.channel_connections set status = 'error', last_sync_error = 'token_expired: sensitive'
where id = 'g';
set local role authenticated;
do $$ begin
  if not exists (select from public.list_channel_connections('c1')
                 where channel = 'facebook' and mode = 'real' and status = 'connected'
                   and last_sync_status = 'error' and error_code = 'rate_limited')
     or not exists (select from public.list_channel_connections('c1')
                    where channel = 'google' and error_code = 'unknown_error') then
    raise exception 'error disclosure or sync confused with connection';
  end if;
end $$;

reset role;
update public.channel_connections set last_sync_error = null where id = 'g';
set local role authenticated;
do $$ begin
  if not exists (select from public.list_channel_connections('c1')
                 where channel = 'google' and status = 'error' and error_code = 'unknown_error') then
    raise exception 'missing error must have a safe fallback';
  end if;
end $$;

reset role;
update public.channel_connections
   set status = case when id = 'g' then 'pending' else 'disconnected' end,
       last_sync_status = 'error', last_sync_error = 'invalid_token'
 where commerce_id = 'c1';
set local role authenticated;
do $$ begin
  if (select count(*) from public.list_channel_connections('c1')
      where status in ('pending', 'disconnected') and last_sync_status = 'error'
        and error_code is null) <> 2 then
    raise exception 'inactive channel must preserve sync history without an actionable error';
  end if;
end $$;

create function pg_temp.expect_denied(p_id text) returns void language plpgsql as $$
begin
  perform public.list_channel_connections(p_id);
  raise exception 'expected 42501';
exception when insufficient_privilege then null;
end $$;
select pg_temp.expect_denied('c2'), pg_temp.expect_denied('missing'), pg_temp.expect_denied(null);
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000033';
select pg_temp.expect_denied('c1');
reset role;
update public.members set status = 'disabled' where id = 'm1';
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000031';
select pg_temp.expect_denied('c1');
rollback;

-- 03-03 · D-008 / T-029: connect_simulated_channel, owner only, never over a real connection.
begin;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-000000000041'),
  ('00000000-0000-0000-0000-000000000042'),
  ('00000000-0000-0000-0000-000000000043');
insert into public.commerces (id, name) values ('k1', 'Um'), ('k2', 'Dois');
insert into public.members (id, commerce_id, auth_user_id, name, email, role) values
  ('n1','k1','00000000-0000-0000-0000-000000000041','Um','one@example.test','owner'),
  ('n2','k2','00000000-0000-0000-0000-000000000042','Dois','two@example.test','owner'),
  ('n3','k1','00000000-0000-0000-0000-000000000043','Três','three@example.test','manager');
insert into public.channel_connections (id, commerce_id, channel, mode, status, credential_ref)
  values ('real-fb', 'k2', 'facebook', 'real', 'connected', 'secret');


set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000041';
create function pg_temp.expect_code(p_commerce text, p_channel text, p_code text) returns void
language plpgsql as $$
begin
  perform public.connect_simulated_channel(p_commerce, p_channel);
  raise exception 'expected %', p_code;
exception when others then
  if sqlstate <> p_code then raise; end if;
end $$;

do $$
declare v_first timestamptz;
begin
  if has_function_privilege('anon', 'public.connect_simulated_channel(text, text)', 'execute') then
    raise exception 'anonymous may connect';
  end if;
  perform public.connect_simulated_channel('k1', 'google');
  select connected_at into v_first from public.list_channel_connections('k1') where channel = 'google';
  if (select to_jsonb(c) - 'connected_at' from public.list_channel_connections('k1') c where channel = 'google')
     is distinct from jsonb_build_object('channel','google','status','connected','mode','simulated',
       'external_account_name','Perfil de demonstração no Google','token_expires_at',null,
       'last_sync_at',null,'last_sync_status',null,'error_code',null)
     or v_first is null
     or not exists (select from public.list_channel_connections('k1')
                    where channel = 'facebook' and status = 'disconnected') then
    raise exception 'simulated connection not created as expected';
  end if;
end $$;
-- A second call is a no-op and keeps the activation mark (now() is fixed inside the
-- transaction, so move the mark to the past first to catch a call that resets it).
reset role;
update public.channel_connections set connected_at = '2026-11-15Z'
 where commerce_id = 'k1' and channel = 'google';
set local role authenticated;
do $$ begin
  perform public.connect_simulated_channel('k1', 'google');
  if (select connected_at from public.list_channel_connections('k1') where channel = 'google')
     is distinct from '2026-11-15Z'::timestamptz then
    raise exception 'idempotent call moved connected_at';
  end if;
end $$;
select pg_temp.expect_code('k1', 'instagram', '22023'), pg_temp.expect_code('k1', null, '22023'),
       pg_temp.expect_code('k2', 'google', '42501'), pg_temp.expect_code('missing', 'google', '42501');

-- Resume: an expired simulated connection keeps its mark; a disconnected one gets a new mark.
reset role;
update public.channel_connections
   set status = 'expired', connected_at = '2026-12-01Z', last_sync_status = 'error',
       last_sync_error = 'token_expired', token_expires_at = '2026-12-02Z'
 where commerce_id = 'k1' and channel = 'google';
insert into public.channel_connections (id, commerce_id, channel, mode, status, connected_at)
  values ('old-fb', 'k1', 'facebook', 'simulated', 'disconnected', '2026-11-01Z');
set local role authenticated;
do $$ begin
  perform public.connect_simulated_channel('k1', 'google');
  perform public.connect_simulated_channel('k1', 'facebook');
  if not exists (select from public.list_channel_connections('k1')
                 where channel = 'google' and status = 'connected' and error_code is null
                   and last_sync_status is null and token_expires_at is null
                   and connected_at = '2026-12-01Z')
     or not exists (select from public.list_channel_connections('k1')
                    where channel = 'facebook' and status = 'connected'
                      and connected_at > '2026-12-01Z') then
    raise exception 'resume did not follow the activation rules';
  end if;
end $$;
reset role;
do $$ begin
  if exists (select from public.channel_connections
             where commerce_id = 'k1' and last_sync_error is not null) then
    raise exception 'resume kept the stale provider error';
  end if;
end $$;
set local role authenticated;

-- Manager and disabled owner are refused; a real connection is never replaced.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000043';
select pg_temp.expect_code('k1', 'facebook', '42501');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000042';
select pg_temp.expect_code('k2', 'facebook', '23505');
reset role;
do $$ begin
  if (select (mode, status, credential_ref) from public.channel_connections where id = 'real-fb')
     is distinct from ('real'::text, 'connected'::text, 'secret'::text) then
    raise exception 'real connection was changed';
  end if;
end $$;
update public.members set status = 'disabled' where id = 'n1';
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000041';
select pg_temp.expect_code('k1', 'google', '42501');
rollback;
