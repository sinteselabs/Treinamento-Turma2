-- 03-09 · FR-11 / FR-13 / D-010 / D-011 / T-012.
-- The only write path to automation_configs: the owner or an active member granted
-- configure_automation saves a validated config, and each effective change
-- increments config_version. The expected version rejects lost updates between
-- two editors. Format of selection_criteria_json: docs/specs/03-09-elegibilidade.md.
create function public.save_automation_config(
  p_commerce_id text,
  p_expected_version integer,
  p_enabled boolean,
  p_selection_criteria jsonb,
  p_default_tone text default null
) returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_criteria jsonb := p_selection_criteria;
  v_tone text := nullif(trim(p_default_tone), '');
  v_config public.automation_configs;
  v_member_id text;
  v_version integer;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  -- Unknown and foreign commerces fail alike, so nothing about them is revealed.
  if private.can_access(p_commerce_id, 'configure_automation') is not true then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  if p_enabled is null then
    raise exception 'Invalid enabled' using errcode = '22023';
  end if;
  if jsonb_typeof(v_criteria) is distinct from 'object' then
    raise exception 'Invalid selection criteria' using errcode = '22023';
  end if;
  if exists (select from jsonb_object_keys(v_criteria) k
             where k not in ('ratings', 'recommendation_types', 'include_without_text')) then
    raise exception 'Unknown selection criterion' using errcode = '22023';
  end if;
  -- CASE keeps jsonb_array_elements away from non-arrays.
  if (case when jsonb_typeof(v_criteria->'ratings') = 'array'
          then exists (select from jsonb_array_elements(v_criteria->'ratings') e
                       where e not in ('1', '2', '3', '4', '5'))
          else true end) then
    raise exception 'Invalid ratings' using errcode = '22023';
  end if;
  if (case when jsonb_typeof(v_criteria->'recommendation_types') = 'array'
          then exists (select from jsonb_array_elements(v_criteria->'recommendation_types') e
                       where e not in ('"positive"', '"negative"'))
          else true end) then
    raise exception 'Invalid recommendation types' using errcode = '22023';
  end if;
  if jsonb_typeof(v_criteria->'include_without_text') is distinct from 'boolean' then
    raise exception 'Invalid include_without_text' using errcode = '22023';
  end if;
  -- Same rule as generateReply in _shared/ai/reply.ts (^[\p{L} -]{1,30}$), restricted to
  -- Latin letters so it never accepts a tone the AI step would block, whatever the DB locale.
  if v_tone !~ '^[A-Za-zÀ-ÖØ-öø-ÿ -]{1,30}$' then
    raise exception 'Invalid tone' using errcode = '22023';
  end if;

  select * into v_config from public.automation_configs c
   where c.commerce_id = p_commerce_id
   for update;
  if not found then
    raise exception 'Automation config not found' using errcode = 'P0002';
  end if;
  if p_expected_version is distinct from v_config.config_version then
    raise exception 'Automation config changed' using errcode = '40001';
  end if;
  if (v_config.enabled, v_config.selection_criteria_json, v_config.default_tone)
     is not distinct from (p_enabled, v_criteria, v_tone) then
    return v_config.config_version;
  end if;

  select m.id into v_member_id from public.members m
   where m.commerce_id = p_commerce_id
     and m.auth_user_id = (select auth.uid()) and m.status = 'active';
  update public.automation_configs
     set enabled = p_enabled, selection_criteria_json = v_criteria, default_tone = v_tone,
         config_version = config_version + 1, updated_by_member_id = v_member_id,
         updated_at = now()
   where id = v_config.id
  returning config_version into v_version;
  return v_version;
end;
$$;
revoke all on function public.save_automation_config(text, integer, boolean, jsonb, text)
  from public, anon;
grant execute on function public.save_automation_config(text, integer, boolean, jsonb, text)
  to authenticated;
