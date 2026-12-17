-- FR-06 / FR-14. A sugestão só preenche um rascunho, sem enviar ao canal.
alter table public.automation_configs add column assisted boolean not null default false;

create function public.save_reply_preferences(p_commerce_id text, p_expected_version integer,
    p_enabled boolean, p_assisted boolean, p_selection_criteria jsonb, p_default_tone text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  saved integer;
begin
  saved := public.save_automation_config(p_commerce_id, p_expected_version,
    p_enabled, p_selection_criteria, p_default_tone);
  update public.automation_configs set assisted = p_assisted and not p_enabled,
    config_version = p_expected_version + 1, updated_at = now(),
    updated_by_member_id = private.response_actor(p_commerce_id, 'configure_automation')
    where commerce_id = p_commerce_id and assisted is distinct from (p_assisted and not p_enabled);
  if found then return p_expected_version + 1; end if;
  return saved;
end $$;

create function public.assisted_replies(p_commerce_id text) returns boolean
language sql stable security definer set search_path = '' as $$
  select assisted and not enabled from public.automation_configs
    where commerce_id = p_commerce_id and private.can_access(p_commerce_id,'view_reviews')
      and private.can_access(p_commerce_id,'write_responses')
$$;

-- T-029. A função recebe apenas IDs do navegador. A prévia usa texto fixo.
create table private.suggestion_limits (
  member_id text primary key references public.members(id) on delete cascade,
  requested_at timestamptz not null
);
revoke all on private.suggestion_limits from public, anon, authenticated, service_role;

create function public.suggestion_input(p_commerce_id text, p_review_id text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor text;
  result jsonb;
begin
  if p_review_id is null then
    actor := private.response_actor(p_commerce_id, 'configure_automation');
    result := jsonb_build_object('channel','google','rating',5,'text','Adorei o atendimento! Vou voltar!');
  else
    actor := private.response_actor(p_commerce_id, 'write_responses');
    perform private.response_actor(p_commerce_id, 'view_reviews');
    select jsonb_strip_nulls(jsonb_build_object('text',coalesce(r.review_text,''),
      'channel',r.channel,'rating',r.rating,'recommendation',r.recommendation_type,
      'authorName',r.author_name,'authorId',r.author_external_id,'tone',c.default_tone))
      into strict result from public.reviews r
      join public.automation_configs c on c.commerce_id = r.commerce_id
      where r.commerce_id = p_commerce_id and r.id = p_review_id and r.origin = 'synthetic';
  end if;
  insert into private.suggestion_limits values (actor, now())
    on conflict (member_id) do update set requested_at = now()
    where suggestion_limits.requested_at < now() - interval '10 seconds';
  if not found then raise exception 'Try later' using errcode = '54000'; end if;
  return result;
end $$;

create function public.create_assisted_response(p_commerce_id text, p_review_id text, p_body text)
returns public.responses language plpgsql security definer set search_path = '' as $$
declare
  saved public.responses;
begin
  saved := public.create_response(p_commerce_id, p_review_id, p_body);
  update public.responses set origin = 'ai_edited' where id = saved.id returning * into saved;
  return saved;
end $$;

revoke all on function public.save_reply_preferences(text,integer,boolean,boolean,jsonb,text),
  public.suggestion_input(text,text), public.assisted_replies(text), public.create_assisted_response(text,text,text)
  from public, anon, service_role;
grant execute on function public.save_reply_preferences(text,integer,boolean,boolean,jsonb,text),
  public.suggestion_input(text,text), public.assisted_replies(text), public.create_assisted_response(text,text,text)
  to authenticated;
