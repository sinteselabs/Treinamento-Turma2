-- D-010 / T-029: browser reads are scoped by active membership and permission.
-- All writes and channel credentials remain server-side until authorized
-- Edge Functions are implemented and independently reviewed.
create or replace function private.can_access(p_commerce_id text, p_action text default null)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.members m
    left join public.member_permissions p
      on p.commerce_id = m.commerce_id and p.member_id = m.id
    where m.commerce_id = p_commerce_id
      and m.auth_user_id = (select auth.uid())
      and m.status = 'active'
      and (
        p_action is null or m.role = 'owner' or
        case p_action
          when 'view_reviews' then coalesce(p.can_view_reviews, false)
          when 'write_responses' then coalesce(p.can_write_responses, false)
          when 'publish_responses' then coalesce(p.can_publish_responses, false)
          when 'edit_responses' then coalesce(p.can_edit_responses, false)
          when 'delete_responses' then coalesce(p.can_delete_responses, false)
          when 'configure_automation' then coalesce(p.can_configure_automation, false)
          else false
        end
      )
  );
$$;
revoke all on function private.can_access(text,text) from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.can_access(text,text) to authenticated;

alter table public.commerces enable row level security;
alter table public.members enable row level security;
alter table public.member_permissions enable row level security;
alter table public.channel_connections enable row level security;
alter table public.reviews enable row level security;
alter table public.responses enable row level security;
alter table public.automation_configs enable row level security;

create policy commerces_member_read on public.commerces for select to authenticated
  using ((select private.can_access(id)));
create policy members_team_read on public.members for select to authenticated
  using ((select private.can_access(commerce_id)));
create policy permissions_team_read on public.member_permissions for select to authenticated
  using ((select private.can_access(commerce_id)));
-- Channel credentials are never exposed through PostgREST.
create policy reviews_authorized_read on public.reviews for select to authenticated
  using ((select private.can_access(commerce_id, 'view_reviews')));
create policy responses_authorized_read on public.responses for select to authenticated
  using ((select private.can_access(commerce_id, 'view_reviews')));
create policy configs_authorized_read on public.automation_configs for select to authenticated
  using ((select private.can_access(commerce_id, 'configure_automation')));

revoke all on public.commerces, public.members, public.member_permissions,
  public.channel_connections, public.reviews, public.responses,
  public.automation_configs from anon, authenticated;
grant select on public.commerces, public.members, public.member_permissions,
  public.reviews, public.responses, public.automation_configs to authenticated;
