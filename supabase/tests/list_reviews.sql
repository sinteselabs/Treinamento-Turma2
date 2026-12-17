-- 03-07 · T-017/T-029. Banco descartável, sem dados pessoais reais.
begin;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-000000000081'),
  ('00000000-0000-0000-0000-000000000082'),
  ('00000000-0000-0000-0000-000000000083');
insert into public.commerces (id,name) values ('a','A'),('b','B');
insert into public.members (id,commerce_id,auth_user_id,name,email,role) values
  ('ma','a','00000000-0000-0000-0000-000000000081','A','a@example.test','staff'),
  ('mb','b','00000000-0000-0000-0000-000000000082','B','b@example.test','owner'),
  ('mc_a','a','00000000-0000-0000-0000-000000000083','C','c@example.test','staff'),
  ('mc_b','b','00000000-0000-0000-0000-000000000083','C','c@example.test','staff');
insert into public.member_permissions (member_id,commerce_id,can_view_reviews) values
  ('ma','a',true), ('mc_a','a',true), ('mc_b','b',true);

do $$ begin
  if has_function_privilege('anon', 'public.list_reviews(text,integer,jsonb,text,text,text)', 'execute')
     or has_function_privilege('service_role', 'public.list_reviews(text,integer,jsonb,text,text,text)', 'execute')
     or not has_function_privilege('authenticated', 'public.list_reviews(text,integer,jsonb,text,text,text)', 'execute') then
    raise exception 'T-029: privilégios incorretos em list_reviews';
  end if;
end $$;
insert into public.channel_connections (id,commerce_id,channel,mode) values
  ('ag','a','google','simulated'), ('af','a','facebook','real'), ('bg','b','google','simulated');

-- 101 empates com microssegundos. Mesmo nome não comprova identidade.
insert into public.reviews (id,commerce_id,channel_connection_id,channel,external_review_id,
                            received_at,author_name,author_external_id,rating)
select 'g'||lpad(n::text,3,'0'), 'a','ag','google',n::text,
       '2026-01-02 12:00:00.123456+00','Alex',case when n in (1,101) then '42' end,5
from generate_series(1,101) n;
insert into public.reviews (id,commerce_id,channel_connection_id,channel,external_review_id,
                            received_at,author_external_id,recommendation_type) values
  ('f','a','af','facebook','1','2026-01-01','42','positive'),
  ('other','b','bg','google','1','2026-01-03','42',null);
update public.channel_connections set mode = 'real' where id = 'ag';

create function pg_temp.denied(query text, expected text) returns void
language plpgsql as $$
begin
  execute query;
  raise exception 'Expected % for %', expected, query;
exception when others then
  if sqlstate <> expected then raise; end if;
end;
$$;

grant execute on function pg_temp.denied(text,text) to anon, authenticated;
select pg_temp.denied($q$update public.reviews set origin='live' where id='g001'$q$, '22023');
select pg_temp.denied($q$insert into public.reviews
  (id,commerce_id,channel_connection_id,channel,external_review_id,origin)
  values ('bad','a','af','facebook','bad','synthetic')$q$, '22023');
set local role anon;
select pg_temp.denied($q$select public.list_reviews('a')$q$, '42501');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000081';
select pg_temp.denied($q$select public.list_reviews('b')$q$, '42501');
select pg_temp.denied($q$select public.list_reviews('a',101)$q$, '22023');
select pg_temp.denied($q$select public.list_reviews('a',0)$q$, '22023');
select pg_temp.denied($q$select public.list_reviews('a',null)$q$, '22023');
select pg_temp.denied($q$select public.list_reviews('a',1,'{"received_at":"2026-02-30T10:00:00Z","id":"f"}')$q$, '22023');
select pg_temp.denied($q$select public.list_reviews('a',1,'{}')$q$, '22023');
select pg_temp.denied($q$select public.list_reviews('a',1,'{"received_at":"bad","id":"f"}')$q$, '22023');
select pg_temp.denied($q$select public.list_reviews('a',p_author_external_id=>'42')$q$, '22023');
select pg_temp.denied($q$select public.list_reviews('a',p_channel=>'google',p_author_external_id=>' ')$q$, '22023');
select pg_temp.denied($q$select public.list_reviews('a',p_channel=>'other')$q$, '22023');
select pg_temp.denied($q$select public.list_reviews('a',p_origin=>'simulated')$q$, '22023');

do $$
declare
  first_page jsonb := public.list_reviews('a',100);
  second_page jsonb := public.list_reviews('a',2,first_page->'next_cursor');
  history jsonb := public.list_reviews('a',p_channel=>'google',p_author_external_id=>'42');
  fb jsonb := public.list_reviews('a',p_origin=>'live');
begin
  if jsonb_array_length(first_page->'reviews') <> 100
     or first_page#>>'{reviews,0,id}' <> 'g101' or first_page#>>'{reviews,99,id}' <> 'g002'
     or first_page#>>'{next_cursor,id}' <> 'g002'
     or jsonb_array_length(second_page->'reviews') <> 2
     or second_page#>>'{reviews,0,id}' <> 'g001' or second_page#>>'{reviews,1,id}' <> 'f'
     or second_page->'next_cursor' is distinct from 'null'::jsonb
     or (select count(distinct item->>'id') from jsonb_array_elements(
         (first_page->'reviews') || (second_page->'reviews')) item) <> 102 then
    raise exception 'T-017: cursor duplicou ou perdeu avaliações';
  end if;
  if jsonb_array_length(history->'reviews') <> 2
     or not (history->'reviews' @> '[{"id":"g101","origin":"synthetic","author_name":"Alex","rating":5},{"id":"g001"}]')
     or jsonb_array_length(fb->'reviews') <> 1
     or not (fb->'reviews' @> '[{"id":"f","channel":"facebook","author_name":null,"recommendation_type":"positive"}]')
     or public.list_reviews('a',p_channel=>'google',p_origin=>'live')
        <> '{"reviews":[],"next_cursor":null}'::jsonb then
    raise exception 'UC-02: filtro, origem ou histórico incorreto';
  end if;
end;
$$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000083';
set local timezone = 'America/Sao_Paulo';
do $$
declare
  p1 jsonb := public.list_reviews('a', 100);
  p2 jsonb := public.list_reviews('a', 2, p1->'next_cursor');
begin
  if jsonb_array_length(p1->'reviews') <> 100
     or jsonb_array_length(p2->'reviews') <> 2
     or p1#>>'{next_cursor,received_at}' !~ '([+]00:00|Z)$'
     or exists (select from jsonb_array_elements((p1->'reviews') || (p2->'reviews')) item
                where item->>'id' = 'other') then
    raise exception 'T-017/T-029: filtro por comércio ou fuso UTC do cursor falhou';
  end if;
end $$;
set local timezone = 'UTC';

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000082';
select pg_temp.denied($q$select public.list_reviews('a')$q$, '42501');
do $$ begin
  if public.list_reviews('b')#>>'{reviews,0,id}' is distinct from 'other' then
    raise exception 'T-029: dono não vê a própria avaliação';
  end if;
end $$;
reset role;
-- T-017 · psql -v measure=1 exibe os planos internos da RPC no banco descartável.
\if :{?measure}
insert into public.reviews(id,commerce_id,channel_connection_id,channel,external_review_id,received_at,author_external_id)
select 'v'||n,'a','ag','google','v'||n,'2026-12-15 12:00:00+00'::timestamptz - n*interval '1 minute','p'||(n%100)
from generate_series(1,20000) n;
analyze public.reviews;
load 'auto_explain';
set local auto_explain.log_min_duration = 0;
set local auto_explain.log_nested_statements = true;
set local auto_explain.log_analyze = true;
set local auto_explain.log_timing = false;
set local auto_explain.log_level = notice;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000081';
select jsonb_array_length(public.list_reviews('a',100)->'reviews');
select jsonb_array_length(public.list_reviews('a',100,'{"received_at":"2026-12-05T00:00:00Z","id":"v10000"}')->'reviews');
select jsonb_array_length(public.list_reviews('a',100,null,'google',null,'p17')->'reviews');
reset role;
set local auto_explain.log_min_duration = -1;
\endif

update public.member_permissions set can_view_reviews = false where member_id = 'ma';
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000081';
select pg_temp.denied($q$select public.list_reviews('a')$q$, '42501');
rollback;
