-- 03-03 · D-008 / D-010 / UC-02 / T-029: the owner connects a channel in simulated mode.
-- A simulated connection never replaces a real one, and no credential is stored.
create function public.connect_simulated_channel(p_commerce_id text, p_channel text)
returns void
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_current public.channel_connections%rowtype;
begin
  if private.is_commerce_owner(p_commerce_id) is not true then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  if p_channel is null or p_channel not in ('google', 'facebook') then
    raise exception 'Invalid channel' using errcode = '22023';
  end if;

  insert into public.channel_connections
    (id, commerce_id, channel, mode, status, external_account_name, connected_at)
  values (gen_random_uuid()::text, p_commerce_id, p_channel, 'simulated', 'connected',
          case p_channel when 'google' then 'Perfil de demonstração no Google'
                         else 'Página de demonstração no Facebook' end,
          now())
  on conflict (commerce_id, channel) do nothing;

  select * into v_current from public.channel_connections
   where commerce_id = p_commerce_id and channel = p_channel
   for update;

  if v_current.mode = 'real' then
    raise exception 'Real connection exists' using errcode = '23505';
  end if;
  if v_current.status = 'connected' then
    return; -- Idempotent: the activation mark (connected_at) stays the same.
  end if;

  -- Resume: only a new connection after "disconnected" moves the activation mark;
  -- expired or failed simulated connections keep it, and their stale error is cleared.
  update public.channel_connections
     set status = 'connected',
         connected_at = case when v_current.status = 'disconnected' or v_current.connected_at is null
                             then now() else v_current.connected_at end,
         last_sync_status = null, last_sync_error = null, token_expires_at = null,
         updated_at = now()
   where id = v_current.id;
end;
$$;
revoke all on function public.connect_simulated_channel(text, text) from public, anon, service_role;
grant execute on function public.connect_simulated_channel(text, text) to authenticated;
