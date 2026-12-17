-- T-029 / FR-04 / D-008. Exercita as operações do painel com identidade fictícia.
begin;
insert into auth.users(id) values ('00000000-0000-0000-0000-000000000090');
insert into public.commerces(id,name) values ('ux','Teste'),('other','Outro');
insert into public.members(id,commerce_id,auth_user_id,name,email,role)
values ('owner','ux','00000000-0000-0000-0000-000000000090','Teste','owner@example.test','owner');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000090';
do $$
declare
  member text;
  inbox jsonb;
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
end $$;
rollback;
