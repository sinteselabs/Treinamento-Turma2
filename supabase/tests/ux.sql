-- T-029 / FR-04 / D-008. Exercita as operações do painel com identidade fictícia.
begin;
insert into auth.users(id) values ('00000000-0000-0000-0000-000000000090');
insert into public.commerces(id,name) values ('ux','Teste'),('other','Outro');
insert into public.members(id,commerce_id,auth_user_id,name,email,role)
values ('owner','ux','00000000-0000-0000-0000-000000000090','Teste','owner@example.test','owner');
insert into public.automation_configs(id,commerce_id) values ('config','ux');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000090';
do $$
declare
  member text;
  inbox jsonb;
  review text;
begin
  begin
    perform public.rename_commerce('other','Inválido');
    raise exception 'alteração cruzada';
  exception when insufficient_privilege then null; end;
  perform public.rename_commerce('ux','Loja');
  member := public.invite_with_permissions('ux','Pessoa','staff@example.test','staff',array['view_reviews']);
  if not exists (select from public.member_permissions where member_id = member and can_view_reviews and not can_publish_responses)
    then raise exception 'permissões incorretas'; end if;
  begin
    perform public.invite_with_permissions('ux','Teste','other@example.test','staff',array['invalid']);
    raise exception 'permissão inválida aceita';
  exception when invalid_parameter_value then null; end;
  if exists (select from public.members where email='other@example.test') then raise exception 'convite parcial'; end if;
  perform public.connect_simulated_channel('ux','google');
  perform public.create_demo_review('ux','google');
  perform public.create_demo_review('ux','google');
  perform public.connect_simulated_channel('ux','facebook');
  perform public.create_demo_review('ux','facebook');
  inbox := public.review_inbox('ux',1,p_state=>'pending',p_days=>7);
  if inbox#>>'{counts,total}' <> '2' or inbox#>>'{counts,pending}' <> '2'
    or inbox->>'next_cursor' is null then raise exception 'totais ou cursor %',inbox; end if;
  if jsonb_array_length(public.review_inbox('ux',p_state=>'negative')->'reviews') <> 0
    then raise exception 'filtro negativo'; end if;
  perform public.save_reply_preferences('ux',1,false,true,
    '{"ratings":[4,5],"recommendation_types":["positive"],"include_without_text":false}', 'cordial');
  if public.assisted_replies('ux') is not true then raise exception 'modo assistido'; end if;
  review := inbox#>>'{reviews,0,id}';
  if public.suggestion_input('ux',review)->>'tone' <> 'cordial' then raise exception 'tom'; end if;
  begin
    perform public.suggestion_input('ux',review);
    raise exception 'limite ignorado';
  exception when program_limit_exceeded then null; end;
  perform public.create_assisted_response('ux',review,'Obrigado pela visita!');
  if not exists(select from public.responses where origin='ai_edited' and status='ready')
    then raise exception 'rascunho incorreto'; end if;
end $$;
reset role;
update public.responses set status='published', published_at=now() where commerce_id='ux';
update public.reviews set rating=1 where commerce_id='ux' and channel='google';
set local role authenticated;
do $$ begin
  if jsonb_array_length(public.review_inbox('ux',p_state=>'answered')->'reviews') <> 1
    or jsonb_array_length(public.review_inbox('ux',p_state=>'negative')->'reviews') <> 1
    then raise exception 'resposta ou nota'; end if;
end $$;
rollback;
