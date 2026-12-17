-- 04-03 · D-004 / T-005 / T-022. Banco descartável, sem dados pessoais reais.
begin;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-000000000091'),
  ('00000000-0000-0000-0000-000000000092'),
  ('00000000-0000-0000-0000-000000000093');
insert into public.commerces (id, name) values ('a', 'Loja A'), ('b', 'Loja B');
insert into public.members (id, commerce_id, auth_user_id, name, email, role, status) values
  ('ma_o', 'a', '00000000-0000-0000-0000-000000000091', 'Ana Dona', 'ana@example.test', 'owner', 'active'),
  ('ma_s', 'a', '00000000-0000-0000-0000-000000000092', 'Bia Equipe', 'bia@example.test', 'staff', 'active'),
  ('ma_i', 'a', null, 'Cris Convidado', 'cris@example.test', 'staff', 'invited'),
  ('mb_o', 'b', '00000000-0000-0000-0000-000000000093', 'Beto Dono', 'beto@example.test', 'owner', 'active');
insert into public.member_permissions (member_id, commerce_id, can_view_reviews) values
  ('ma_o', 'a', true), ('ma_s', 'a', true), ('mb_o', 'b', true);
insert into public.automation_configs (id, commerce_id, updated_by_member_id) values
  ('cfg_a', 'a', 'ma_o'), ('cfg_b', 'b', null);
insert into public.channel_connections
  (id, commerce_id, channel, external_account_id, external_account_name, status,
   credential_ref, token_expires_at, mode) values
  ('ag', 'a', 'google', 'acc-a', 'Loja A', 'connected', 'ref-a', now() + interval '1 day', 'simulated'),
  ('bg', 'b', 'google', 'acc-b', 'Loja B', 'connected', 'ref-b', now() + interval '1 day', 'simulated');
insert into public.reviews
  (id, commerce_id, channel_connection_id, channel, external_review_id,
   author_name, author_external_id, review_text, received_at) values
  ('ra1', 'a', 'ag', 'google', 'e1', 'Dani', 'ext-d', 'Texto A1', now()),
  ('ra2', 'a', 'ag', 'google', 'e2', 'Edu', 'ext-e', 'Texto A2', now()),
  ('ra3', 'a', 'ag', 'google', 'e3', 'Fabi', 'ext-f', 'Texto A3', now()),
  ('rb1', 'b', 'bg', 'google', 'e1', 'Gabi', 'ext-g', 'Texto B1', now());
insert into public.responses
  (id, commerce_id, review_id, channel, body, origin, status, published_at, external_reply_id, author_member_id) values
  ('resp_a1', 'a', 'ra1', 'google', 'Publicada', 'human', 'published', now(), 'ext-a1', 'ma_o'),
  ('resp_a2', 'a', 'ra2', 'google', 'Pronta', 'ai', 'ready', null, null, null),
  ('resp_a3', 'a', 'ra3', 'google', 'Enviando', 'ai', 'publishing', null, null, null),
  ('resp_b1', 'b', 'rb1', 'google', 'B', 'ai', 'pending', null, null, null);
insert into private.member_access_events (commerce_id, actor_member_id, target_member_id, action)
  values ('a', 'ma_o', 'ma_s', 'invited');

create function pg_temp.denied(query text, expected text) returns void
language plpgsql as $$
begin
  execute query;
  raise exception 'Expected % for %', expected, query;
exception when others then
  if sqlstate <> expected then raise; end if;
end;
$$;
grant execute on function pg_temp.denied(text, text) to anon, authenticated;

do $$ begin
  if has_function_privilege('anon', 'public.close_commerce_account(text)', 'execute')
     or not has_function_privilege('authenticated', 'public.close_commerce_account(text)', 'execute')
     or has_table_privilege('authenticated', 'private.account_closures', 'select') then
    raise exception 'T-005: privilégios incorretos no encerramento';
  end if;
end $$;

-- Quem não é o dono ativo do comércio não encerra nada.
set local role anon;
select pg_temp.denied($q$select public.close_commerce_account('a')$q$, '42501');
set local role authenticated;
select pg_temp.denied($q$select public.close_commerce_account('a')$q$, '28000');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000092';
select pg_temp.denied($q$select public.close_commerce_account('a')$q$, '42501');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000093';
select pg_temp.denied($q$select public.close_commerce_account('a')$q$, '42501');
select pg_temp.denied($q$select public.close_commerce_account(null)$q$, '42501');

-- Publicação em andamento adia o encerramento e não muda nada.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000091';
select pg_temp.denied($q$select public.close_commerce_account('a')$q$, '55000');
reset role;
do $$ begin
  if (select status from public.commerces where id = 'a') <> 'active'
     or (select count(*) from public.reviews where commerce_id = 'a') <> 3
     or (select count(*) from public.responses where commerce_id = 'a') <> 3
     or exists (select 1 from private.account_closures) then
    raise exception 'T-005: encerramento recusado alterou dados';
  end if;
end $$;
update public.responses set status = 'ready' where id = 'resp_a3';

-- Encerramento pelo dono.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000091';
do $$
declare v jsonb;
begin
  v := public.close_commerce_account('a');
  if v is distinct from '{"deleted_reviews": 3, "deleted_responses": 3, "anonymized_members": 3,
                          "disconnected_channels": 1}'::jsonb then
    raise exception 'T-005: contagens inesperadas %', v;
  end if;
end $$;
reset role;

do $$ begin
  -- Dados locais do comércio encerrado.
  if exists (select 1 from public.reviews where commerce_id = 'a')
     or exists (select 1 from public.responses where commerce_id = 'a')
     or exists (select 1 from public.automation_configs where commerce_id = 'a')
     or exists (select 1 from public.member_permissions where commerce_id = 'a') then
    raise exception 'T-005: dados locais não foram apagados';
  end if;
  if exists (select 1 from public.channel_connections
              where commerce_id = 'a'
                and (status <> 'disconnected' or credential_ref is not null
                     or external_account_id is not null or external_account_name is not null
                     or token_expires_at is not null)) then
    raise exception 'T-005: canal não foi desconectado e limpo';
  end if;
  -- Equipe sem acesso e sem dados pessoais; a linha fica para a trilha.
  if exists (select 1 from public.members
              where commerce_id = 'a'
                and (status <> 'disabled' or auth_user_id is not null or name <> 'Removido'
                     or email like '%example.test'))
     or (select count(*) from public.members where commerce_id = 'a') <> 3 then
    raise exception 'T-022: dados pessoais da equipe permanecem';
  end if;
  if (select status from public.commerces where id = 'a') <> 'closed'
     or (select name from public.commerces where id = 'a') = 'Loja A'
     or (select closed_at from public.commerces where id = 'a') is null then
    raise exception 'T-005: comércio não foi marcado como encerrado';
  end if;
  -- Trilha mínima: só contagens e a trilha de acesso continua.
  if (select count(*) from private.account_closures
       where commerce_id = 'a' and deleted_responses = 3 and deleted_reviews = 3
         and anonymized_members = 3 and disconnected_channels = 1) <> 1
     or (select count(*) from private.member_access_events where commerce_id = 'a') <> 1 then
    raise exception 'T-005: trilha de encerramento incorreta';
  end if;
  -- Outro comércio intacto.
  if (select count(*) from public.reviews where commerce_id = 'b') <> 1
     or (select count(*) from public.responses where commerce_id = 'b') <> 1
     or (select count(*) from public.automation_configs where commerce_id = 'b') <> 1
     or (select status from public.channel_connections where id = 'bg') <> 'connected'
     or (select credential_ref from public.channel_connections where id = 'bg') is null
     or (select status from public.commerces where id = 'b') <> 'active'
     or not exists (select 1 from public.members
                     where id = 'mb_o' and name = 'Beto Dono' and status = 'active'
                       and auth_user_id is not null) then
    raise exception 'T-005: encerramento afetou outro comércio';
  end if;
end $$;

-- Depois do encerramento ninguém do comércio lê dados nem encerra de novo.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000091';
do $$ begin
  if exists (select 1 from public.commerces where id = 'a') then
    raise exception 'T-005: dono continua com acesso após o encerramento';
  end if;
end $$;
select pg_temp.denied($q$select public.close_commerce_account('a')$q$, '42501');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000092';
do $$ begin
  if exists (select 1 from public.commerces where id = 'a') then
    raise exception 'T-005: integrante continua com acesso após o encerramento';
  end if;
end $$;
reset role;
rollback;
