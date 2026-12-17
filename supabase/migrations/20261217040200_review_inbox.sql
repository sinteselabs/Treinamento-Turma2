create function public.review_inbox(
  p_commerce_id text,
  p_limit integer default 50,
  p_cursor jsonb default null,
  p_channel text default null,
  p_origin text default null,
  p_author_external_id text default null,
  p_state text default null,
  p_days integer default null
) returns jsonb
language plpgsql stable security invoker
set search_path = ''
set timezone = 'UTC'
set plan_cache_mode = force_custom_plan
as $$
declare
  v_received_at timestamptz;
  v_id text;
  v_items jsonb;
  v_next jsonb;
  v_counts jsonb;
begin
  -- T-029: negar sem varrer o comércio alheio. A leitura também aplica a RLS de reviews.
  if not private.can_access(p_commerce_id, 'view_reviews') then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  if p_state not in ('pending','answered','negative') or p_days not in (7,30,90)
     or p_limit is null or p_limit not between 1 and 100
     or p_channel not in ('google', 'facebook') or p_origin not in ('synthetic', 'live')
     or (p_author_external_id is not null and
         (p_channel is null or btrim(p_author_external_id) = '')) then
    raise exception 'Invalid review filters' using errcode = '22023';
  end if;

  if p_cursor is not null then
    if jsonb_typeof(p_cursor->'id') is distinct from 'string' or btrim(p_cursor->>'id') = ''
       or jsonb_typeof(p_cursor->'received_at') is distinct from 'string'
       or p_cursor->>'received_at' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}([.][0-9]{1,6})?(Z|[+]00:00)$' then
      raise exception 'Invalid cursor' using errcode = '22023';
    end if;
    v_id := p_cursor->>'id';
    begin
      v_received_at := (p_cursor->>'received_at')::timestamptz;
    exception when invalid_datetime_format or datetime_field_overflow or invalid_time_zone_displacement_value then
      raise exception 'Invalid cursor date' using errcode = '22023';
    end;
  end if;

  -- T-017. O cursor só restringe a página, nunca os indicadores.
  with filtered as materialized (
    select r.id, r.received_at, (r.rating <= 2 or r.recommendation_type = 'negative') as negative,
      exists (select 1 from public.responses s where s.commerce_id = p_commerce_id
        and s.review_id = r.id and s.status = 'published') as answered
    from public.reviews r
    where r.commerce_id = p_commerce_id
      and (p_channel is null or r.channel = p_channel)
      and (p_origin is null or r.origin = p_origin)
      and (p_days is null or r.received_at >= now() - make_interval(days => p_days))
      and (p_author_external_id is null or r.author_external_id = p_author_external_id)
  ), page as (
    select r.id, r.channel, r.origin, r.external_review_id, r.author_name, r.author_external_id,
           r.review_text, r.rating, r.recommendation_type, r.published_at, r.received_at
    from filtered f join public.reviews r on r.id = f.id and r.commerce_id = p_commerce_id
    where (v_received_at is null or (f.received_at, f.id) < (v_received_at, v_id))
      and (p_state is null or (p_state = 'negative' and f.negative)
        or (p_state = 'pending' and not f.answered) or (p_state = 'answered' and f.answered))
    order by f.received_at desc, f.id desc limit p_limit + 1
  )
  select (select coalesce(jsonb_agg(page order by received_at desc, id desc), '[]'::jsonb) from page),
         jsonb_build_object('total',count(*), 'answered',count(*) filter (where answered),
           'pending',count(*) filter (where not answered), 'negative',count(*) filter (where negative))
    into v_items, v_counts from filtered;

  if jsonb_array_length(v_items) > p_limit then
    v_items := v_items - p_limit;
    v_next := jsonb_build_object('received_at', v_items->-1->'received_at', 'id', v_items->-1->'id');
  end if;
  return jsonb_build_object('reviews', v_items, 'next_cursor', v_next, 'counts', v_counts);
end;
$$;

revoke all on function public.review_inbox(text, integer, jsonb, text, text, text, text, integer) from public, anon, service_role;
grant execute on function public.review_inbox(text, integer, jsonb, text, text, text, text, integer) to authenticated;

-- D-008. Apenas uma amostra fixa por comércio e canal, sem dados enviados pelo usuário.
create function public.create_demo_review(p_commerce_id text, p_channel text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  connection_id text;
begin
  if private.owner_member_id(p_commerce_id) is null then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  select c.id into strict connection_id from public.channel_connections c
    join public.commerces b on b.id = c.commerce_id
    where c.commerce_id = p_commerce_id and c.channel = p_channel and b.status = 'active'
      and c.mode = 'simulated' and c.status = 'connected' and c.connected_at <= now()
    for update of c;
  insert into public.reviews (id, commerce_id, channel_connection_id, channel, origin,
    external_review_id, author_name, rating, recommendation_type, review_text, published_at)
  values (gen_random_uuid()::text, p_commerce_id, connection_id, p_channel, 'synthetic',
    'mesa10-onboarding', 'Cliente de demonstração', case when p_channel = 'google' then 5 end,
    case when p_channel = 'facebook' then 'positive' end,
    'Adorei o atendimento! A equipe foi muito atenciosa. Vou voltar!', now())
  on conflict (commerce_id, channel, external_review_id) do nothing;
end;
$$;
revoke all on function public.create_demo_review(text,text) from public, anon, service_role;
grant execute on function public.create_demo_review(text,text) to authenticated;
