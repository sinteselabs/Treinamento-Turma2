-- 04-03 · D-004 / T-005 / T-022 / FR-02. Encerramento da conta do comércio (parte de dados).
-- O dono encerra: a equipe perde o acesso, os canais são desconectados, avaliações, respostas
-- e configuração locais são apagados, dados pessoais da equipe são anonimizados e fica uma
-- trilha só com contagens. Nada é enviado a Google ou Facebook: respostas já publicadas
-- continuam nos canais (D-008/D-009). O prazo e as exceções legais seguem em aberto (D-004).
create table if not exists private.account_closures (
  id bigint generated always as identity primary key,
  commerce_id text not null references public.commerces (id) on delete restrict,
  closed_at timestamptz not null default now(),
  deleted_responses integer not null,
  deleted_reviews integer not null,
  anonymized_members integer not null,
  disconnected_channels integer not null,
  purged_queue_messages integer not null
);
alter table private.account_closures enable row level security;
revoke all on table private.account_closures from public, anon, authenticated;

create or replace function public.close_commerce_account(p_commerce_id text)
returns jsonb
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_response_ids text[];
  v_responses integer;
  v_reviews integer;
  v_members integer;
  v_channels integer;
  v_purged integer := 0;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  -- Só o dono ativo; depois do encerramento o vínculo está desativado e a chamada é negada.
  if p_commerce_id is null or not private.is_commerce_owner(p_commerce_id) then
    raise exception 'Access denied' using errcode = '42501';
  end if;

  perform 1 from public.commerces where id = p_commerce_id for update;
  -- Trava as respostas antes de olhar o estado: um consumidor não reserva no meio do encerramento.
  select coalesce(array_agg(id), '{}') into v_response_ids
    from (select id from public.responses where commerce_id = p_commerce_id for update) r;
  if exists (select 1 from public.responses
              where commerce_id = p_commerce_id and status = 'publishing') then
    raise exception 'Publication in progress' using errcode = '55000';
  end if;

  -- Mensagens da fila que apontam para respostas apagadas (onde pgmq existe).
  if cardinality(v_response_ids) > 0 and to_regclass('pgmq.q_automation') is not null then
    execute $q$
      select count(*) filter (where pgmq.delete('automation', msg_id))
        from pgmq.q_automation where message->>'response_id' = any($1)
    $q$ into v_purged using v_response_ids;
  end if;

  delete from public.responses where commerce_id = p_commerce_id;
  get diagnostics v_responses = row_count;
  delete from public.reviews where commerce_id = p_commerce_id;
  get diagnostics v_reviews = row_count;
  delete from public.automation_configs where commerce_id = p_commerce_id;

  update public.channel_connections
     set status = 'disconnected', external_account_id = null, external_account_name = null,
         credential_ref = null, token_expires_at = null, last_sync_error = null,
         updated_at = now()
   where commerce_id = p_commerce_id;
  get diagnostics v_channels = row_count;

  -- Acesso encerrado e dados pessoais da equipe removidos. A linha fica (a trilha de acesso
  -- a referencia) sem nome, e-mail nem vínculo com a conta de login.
  delete from public.member_permissions where commerce_id = p_commerce_id;
  update public.members
     set status = 'disabled', auth_user_id = null, name = 'Removido',
         email = 'removido-' || id || '@invalid.invalid', updated_at = now()
   where commerce_id = p_commerce_id;
  get diagnostics v_members = row_count;

  update public.commerces
     set status = 'closed', name = 'Comércio encerrado',
         closure_requested_at = coalesce(closure_requested_at, now()),
         closed_at = now(), updated_at = now()
   where id = p_commerce_id;

  insert into private.account_closures
    (commerce_id, deleted_responses, deleted_reviews, anonymized_members,
     disconnected_channels, purged_queue_messages)
  values (p_commerce_id, v_responses, v_reviews, v_members, v_channels, v_purged);

  return jsonb_build_object(
    'deleted_responses', v_responses, 'deleted_reviews', v_reviews,
    'anonymized_members', v_members, 'disconnected_channels', v_channels);
end;
$$;
revoke all on function public.close_commerce_account(text) from public, anon;
grant execute on function public.close_commerce_account(text) to authenticated;
