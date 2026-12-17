-- 03-09 · FR-11 / D-010 / T-012. Local/CI disposable databases only.
begin;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-000000000041'),
  ('00000000-0000-0000-0000-000000000042'),
  ('00000000-0000-0000-0000-000000000043'),
  ('00000000-0000-0000-0000-000000000044'),
  ('00000000-0000-0000-0000-000000000045');
insert into public.commerces (id, name) values ('c1', 'Um'), ('c2', 'Dois');
insert into public.members (id, commerce_id, auth_user_id, name, email, role, status) values
  ('o1','c1','00000000-0000-0000-0000-000000000041','Um','one@example.test','owner','active'),
  ('o2','c2','00000000-0000-0000-0000-000000000042','Dois','two@example.test','owner','active'),
  ('g','c1','00000000-0000-0000-0000-000000000043','Com','granted@example.test','staff','active'),
  ('n','c1','00000000-0000-0000-0000-000000000044','Sem','none@example.test','manager','active'),
  ('d','c1','00000000-0000-0000-0000-000000000045','Off','off@example.test','staff','disabled');
insert into public.member_permissions (member_id, commerce_id, can_configure_automation) values
  ('g', 'c1', true), ('n', 'c1', false), ('d', 'c1', true);
insert into public.automation_configs (id, commerce_id) values ('a1', 'c1'), ('a2', 'c2');

do $$ begin
  if has_function_privilege('anon',
       'public.save_automation_config(text,integer,boolean,jsonb,text)', 'execute')
     or has_table_privilege('authenticated', 'public.automation_configs', 'insert,update,delete') then
    raise exception 'automation config writable outside the validated function';
  end if;
end $$;

set local role authenticated;
create function pg_temp.expect(p_sql text, p_state text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'expected % but succeeded: %', p_state, p_sql;
exception when others then
  if sqlstate <> p_state then
    raise exception 'expected % got % (%) for: %', p_state, sqlstate, sqlerrm, p_sql;
  end if;
end $$;

-- Owner saves; repeating the same config keeps the version; a stale version is refused.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000041';
do $$ begin
  if public.save_automation_config('c1', 1, true,
       '{"ratings":[4,5],"recommendation_types":["positive"],"include_without_text":false}',
       ' cordial ') <> 2
     or public.save_automation_config('c1', 2, true,
       '{"ratings":[4,5],"recommendation_types":["positive"],"include_without_text":false}',
       'cordial') <> 2 then
    raise exception 'each effective change must increment config_version exactly once';
  end if;
end $$;
select pg_temp.expect($$select public.save_automation_config('c1', 1, false,
  '{"ratings":[],"recommendation_types":[],"include_without_text":false}')$$, '40001');

-- Invalid configs are refused with a reason and change nothing.
select pg_temp.expect(format('select public.save_automation_config(%L, 2, %s, %L::jsonb, %L)',
         'c1', enabled, criteria, tone), '22023')
from (values
  ('null', '{"ratings":[],"recommendation_types":[],"include_without_text":false}', null),
  ('true', null, null),
  ('true', '[]', null),
  ('true', '{}', null),
  ('true', '{"ratings":[5],"recommendation_types":[],"include_without_text":false,"x":1}', null),
  ('true', '{"ratings":[0],"recommendation_types":[],"include_without_text":false}', null),
  ('true', '{"ratings":[6],"recommendation_types":[],"include_without_text":false}', null),
  ('true', '{"ratings":["5"],"recommendation_types":[],"include_without_text":false}', null),
  ('true', '{"ratings":5,"recommendation_types":[],"include_without_text":false}', null),
  ('true', '{"ratings":[5],"recommendation_types":["neutral"],"include_without_text":false}', null),
  ('true', '{"ratings":[5],"recommendation_types":"positive","include_without_text":false}', null),
  ('true', '{"ratings":[5],"recommendation_types":[],"include_without_text":"false"}', null),
  ('true', '{"ratings":[5],"recommendation_types":[]}', null),
  ('true', '{"ratings":[5],"recommendation_types":[],"include_without_text":true}', repeat('a', 31)),
  -- Tones that generateReply would block (#88 review): punctuation, digits, markup.
  ('true', '{"ratings":[5],"recommendation_types":[],"include_without_text":true}', 'cordial!'),
  ('true', '{"ratings":[5],"recommendation_types":[],"include_without_text":true}', 'tom 2'),
  ('true', '{"ratings":[5],"recommendation_types":[],"include_without_text":true}', '<b>cordial</b>')
) as cases(enabled, criteria, tone);

-- Without the permission, from another commerce or disabled: refused on the server (T-012).
select pg_temp.expect($$select public.save_automation_config('c2', 1, true,
  '{"ratings":[5],"recommendation_types":[],"include_without_text":false}')$$, '42501');
select pg_temp.expect($$select public.save_automation_config('missing', 1, true,
  '{"ratings":[5],"recommendation_types":[],"include_without_text":false}')$$, '42501');
select pg_temp.expect($$select public.save_automation_config(null, 1, true,
  '{"ratings":[5],"recommendation_types":[],"include_without_text":false}')$$, '42501');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000044';
select pg_temp.expect($$select public.save_automation_config('c1', 2, false,
  '{"ratings":[],"recommendation_types":[],"include_without_text":false}')$$, '42501');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000045';
select pg_temp.expect($$select public.save_automation_config('c1', 2, false,
  '{"ratings":[],"recommendation_types":[],"include_without_text":false}')$$, '42501');
set local request.jwt.claim.sub = '';
select pg_temp.expect($$select public.save_automation_config('c1', 2, false,
  '{"ratings":[],"recommendation_types":[],"include_without_text":false}')$$, '28000');

-- FR-11: a member granted configure_automation may save too.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000043';
do $$ begin
  if public.save_automation_config('c1', 2, false,
       '{"ratings":[1,2,3,4,5],"recommendation_types":["positive","negative"],"include_without_text":true}',
       '  ') <> 3 then
    raise exception 'delegated save failed';
  end if;
end $$;

reset role;
do $$ begin
  if (select (enabled, config_version, selection_criteria_json, default_tone, updated_by_member_id)
      from public.automation_configs where commerce_id = 'c1') is distinct from (false, 3,
        '{"ratings":[1,2,3,4,5],"recommendation_types":["positive","negative"],"include_without_text":true}'::jsonb,
        null::text, 'g'::text)
     or exists (select from public.automation_configs
                where commerce_id = 'c2' and (config_version <> 1 or enabled)) then
    raise exception 'saved config or isolation between commerces is wrong';
  end if;
end $$;
rollback;
