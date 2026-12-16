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
