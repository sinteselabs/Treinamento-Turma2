-- 03-07 · FR-05/D-008: a troca de modo do canal não reclassifica avaliações antigas.
alter table public.reviews add column origin text check (origin in ('synthetic', 'live'));

update public.reviews r
   set origin = case c.mode when 'simulated' then 'synthetic' when 'real' then 'live' end
  from public.channel_connections c
 where (c.commerce_id, c.id, c.channel) = (r.commerce_id, r.channel_connection_id, r.channel);

alter table public.reviews alter column origin set not null;

create function private.set_review_origin() returns trigger
language plpgsql security invoker set search_path = ''
as $$
declare
  v_origin text;
begin
  if tg_op = 'UPDATE' then
    if (new.origin, new.commerce_id, new.channel_connection_id, new.channel)
       is distinct from (old.origin, old.commerce_id, old.channel_connection_id, old.channel) then
      raise exception 'Review source cannot change' using errcode = '22023';
    end if;
    return new;
  end if;

  select case c.mode when 'simulated' then 'synthetic' when 'real' then 'live' end
    into v_origin from public.channel_connections c
   where (c.commerce_id, c.id, c.channel) = (new.commerce_id, new.channel_connection_id, new.channel);
  if v_origin is null or (new.origin is not null and new.origin <> v_origin) then
    raise exception 'Invalid review source' using errcode = '22023';
  end if;
  new.origin := v_origin;
  return new;
end;
$$;
revoke all on function private.set_review_origin() from public, anon, authenticated;

create trigger set_review_origin
before insert or update of origin, commerce_id, channel_connection_id, channel on public.reviews
for each row execute function private.set_review_origin();

-- T-017: as duas colunas do cursor precisam da mesma direção na comparação por tupla.
drop index public.idx_reviews_commerce_received;
create index idx_reviews_commerce_received on public.reviews (commerce_id, received_at desc, id desc);
drop index public.idx_reviews_commerce_author;
create index idx_reviews_commerce_author
  on public.reviews (commerce_id, channel, author_external_id, received_at desc, id desc)
  where author_external_id is not null;

create function public.list_reviews(
  p_commerce_id text,
  p_limit integer default 50,
  p_cursor jsonb default null,
  p_channel text default null,
  p_origin text default null,
  p_author_external_id text default null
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
begin
  -- T-029: negar sem varrer o comércio alheio. A leitura também aplica a RLS de reviews.
  if not private.can_access(p_commerce_id, 'view_reviews') then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  if p_limit is null or p_limit not between 1 and 100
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

  select coalesce(jsonb_agg(page order by page.received_at desc, page.id desc), '[]'::jsonb)
    into v_items
    from (
      select r.id, r.channel, r.origin, r.external_review_id, r.author_name, r.author_external_id,
             r.review_text, r.rating, r.recommendation_type, r.published_at, r.received_at
        from public.reviews r
       where r.commerce_id = p_commerce_id
         and (v_received_at is null or (r.received_at, r.id) < (v_received_at, v_id))
         and (p_channel is null or r.channel = p_channel)
         and (p_origin is null or r.origin = p_origin)
         and (p_author_external_id is null or r.author_external_id = p_author_external_id)
       order by r.received_at desc, r.id desc
       limit p_limit + 1
    ) page;

  if jsonb_array_length(v_items) > p_limit then
    v_items := v_items - p_limit;
    v_next := jsonb_build_object('received_at', v_items->-1->'received_at', 'id', v_items->-1->'id');
  end if;
  return jsonb_build_object('reviews', v_items, 'next_cursor', v_next);
end;
$$;

revoke all on function public.list_reviews(text, integer, jsonb, text, text, text) from public, anon, service_role;
grant execute on function public.list_reviews(text, integer, jsonb, text, text, text) to authenticated;
