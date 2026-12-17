-- D-010 / T-028/T-029. Run only in a disposable database.
begin;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002');
insert into public.commerces (id,name) values ('c1','Comércio 1'),('c2','Comércio 2');
insert into public.members (id,commerce_id,auth_user_id,name,email,role) values
  ('m1','c1','00000000-0000-0000-0000-000000000001','Pessoa 1','one@example.test','staff'),
  ('m2','c2','00000000-0000-0000-0000-000000000002','Pessoa 2','two@example.test','owner');
insert into public.member_permissions (member_id,commerce_id,can_view_reviews)
  values ('m1','c1',true),('m2','c2',false);
insert into public.channel_connections (id,commerce_id,channel)
  values ('cc1','c1','google'),('cc2','c2','google');
insert into public.reviews (id,commerce_id,channel_connection_id,channel,external_review_id)
  values ('r1','c1','cc1','google','ext1'),('r2','c2','cc2','google','ext2');

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
do $$ begin
  -- T-019: consultas diretas pelos IDs conhecidos das duas contas.
  if not exists (select 1 from public.commerces where id = 'c1')
     or exists (select 1 from public.commerces where id = 'c2')
     or not exists (select 1 from public.reviews where id = 'r1')
     or exists (select 1 from public.reviews where id = 'r2') then
    raise exception 'T-019: isolamento por ID falhou para m1';
  end if;
  if (select count(*) from public.commerces) <> 1 then
    raise exception 'member sees another commerce';
  end if;
  if (select count(*) from public.reviews) <> 1 then
    raise exception 'member with view permission sees wrong reviews';
  end if;
  if has_table_privilege(current_user, 'public.channel_connections', 'select') then
    raise exception 'channel credentials exposed';
  end if;
  if private.can_access('c1','publish_responses') then
    raise exception 'ungranted publish permission accepted';
  end if;
  if exists (
    select 1 from unnest(array[
      'write_responses','publish_responses','edit_responses',
      'delete_responses','configure_automation','unknown_action'
    ]) as action
    where private.can_access('c1', action)
  ) then
    raise exception 'ungranted action accepted';
  end if;
end $$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
do $$ begin
  -- T-019: consultas diretas pelos IDs conhecidos das duas contas.
  if not exists (select 1 from public.commerces where id = 'c2')
     or exists (select 1 from public.commerces where id = 'c1')
     or not exists (select 1 from public.reviews where id = 'r2')
     or exists (select 1 from public.reviews where id = 'r1') then
    raise exception 'T-019: isolamento por ID falhou para m2';
  end if;
  if (select count(*) from public.reviews) <> 1 then
    raise exception 'owner review access or isolation failed';
  end if;
  if not private.can_access('c2','publish_responses') then
    raise exception 'owner permission denied';
  end if;
  if private.can_access('c1') then
    raise exception 'owner crossed commerce';
  end if;
end $$;

reset role;
update public.members set status = 'disabled' where id = 'm1';
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
do $$ begin
  if (select count(*) from public.commerces) <> 0
     or (select count(*) from public.reviews) <> 0 then
    raise exception 'disabled member retained access';
  end if;
end $$;
rollback;
