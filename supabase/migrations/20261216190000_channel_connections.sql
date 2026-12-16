-- 02-01 / 02-03 · D-008 / D-009 / D-010 / T-007 / T-029.
-- Never assign a simulated mode to unclassified historical connections.
do $$
begin
  lock table public.channel_connections in access exclusive mode;
  if exists (select from public.channel_connections) then
    raise exception 'Existing channel connections require explicit mode classification'
      using hint = 'See docs/data-model.md before applying this migration to a populated database.';
  end if;
  alter table public.channel_connections
    add column mode text not null default 'simulated' check (mode in ('simulated', 'real'));
end;
$$;

-- The browser must never read credential_ref or arbitrary provider errors.
create function public.list_channel_connections(p_commerce_id text)
returns table (
  channel text,
  status text,
  mode text,
  external_account_name text,
  connected_at timestamptz,
  token_expires_at timestamptz,
  last_sync_at timestamptz,
  last_sync_status text,
  error_code text
)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if private.is_commerce_owner(p_commerce_id) is not true then
    raise exception 'Access denied' using errcode = '42501';
  end if;

  return query
    select channels.name, coalesce(c.status, 'disconnected'), coalesce(c.mode, 'simulated'),
           c.external_account_name, c.connected_at, c.token_expires_at,
           c.last_sync_at, c.last_sync_status,
           case
             when c.status in ('pending', 'disconnected') then null
             when c.status = 'expired' then 'token_expired'
             when c.status = 'error' or c.last_sync_status = 'error' then
               case c.last_sync_error
                 when 'token_expired' then 'token_expired'
                 when 'invalid_token' then 'invalid_token'
                 when 'insufficient_scope' then 'insufficient_scope'
                 when 'rate_limited' then 'rate_limited'
                 when 'timeout' then 'timeout'
                 else 'unknown_error'
               end
           end
      from (values (1, 'google'), (2, 'facebook')) as channels(position, name)
      left join public.channel_connections c
        on c.commerce_id = p_commerce_id and c.channel = channels.name
     order by channels.position;
end;
$$;
revoke all on function public.list_channel_connections(text) from public, anon, service_role;
grant execute on function public.list_channel_connections(text) to authenticated;
