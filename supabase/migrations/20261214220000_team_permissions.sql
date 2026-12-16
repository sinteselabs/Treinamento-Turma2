-- 03-02 · FR-03 / FR-04 / FR-12 / UC-01 / D-010 / T-012 / T-029.
-- Only the active owner invites people and grants or revokes each of the six
-- permissions. Invited members start without grants and accept or decline each
-- invitation from a confirmed e-mail. Only the owner reads the team; others read
-- only their own row. Every change of access is audited without names or e-mails.

create table if not exists private.member_access_events (
  id bigint generated always as identity primary key,
  commerce_id text not null references public.commerces (id) on delete restrict,
  actor_member_id text not null,
  target_member_id text not null,
  action text not null check (action in (
    'invited', 'accepted', 'declined', 'permission_granted', 'permission_revoked',
    'disabled', 'enabled')),
  permission text check (permission is null or permission in (
    'view_reviews', 'write_responses', 'publish_responses',
    'edit_responses', 'delete_responses', 'configure_automation')),
  created_at timestamptz not null default now(),
  foreign key (commerce_id, actor_member_id)
    references public.members (commerce_id, id) on delete restrict,
  foreign key (commerce_id, target_member_id)
    references public.members (commerce_id, id) on delete restrict
);
create index if not exists idx_member_access_events_commerce
  on private.member_access_events (commerce_id, created_at);
alter table private.member_access_events enable row level security;
revoke all on private.member_access_events from public, anon, authenticated;

create index if not exists idx_members_pending_email
  on public.members (lower(email)) where status = 'invited';

-- Member id of the caller when it is the active owner of the commerce, else null.
create or replace function private.owner_member_id(p_commerce_id text)
returns text
language sql stable security definer
set search_path = ''
as $$
  select m.id from public.members m
  where m.commerce_id = p_commerce_id
    and m.auth_user_id = (select auth.uid())
    and m.role = 'owner'
    and m.status = 'active';
$$;
revoke all on function private.owner_member_id(text) from public, anon, authenticated;

-- Locks a non-owner member of a commerce the caller owns. Unknown members and
-- members of other commerces fail alike, so nothing about them is revealed (UC-01).
create or replace function private.lock_managed_member(
  p_member_id text,
  out commerce_id text,
  out actor_member_id text,
  out status text
)
language plpgsql security definer
set search_path = ''
as $$
declare
  v_role text;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  -- The row lock serializes concurrent changes to one member, so each effective
  -- change is applied and audited exactly once.
  select m.commerce_id, m.role, m.status into commerce_id, v_role, status
  from public.members m where m.id = p_member_id
  for update;
  actor_member_id := private.owner_member_id(commerce_id);
  if actor_member_id is null then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_role = 'owner' then
    raise exception 'Owner access cannot be changed' using errcode = '22023';
  end if;
end;
$$;
revoke all on function private.lock_managed_member(text) from public, anon, authenticated;

create or replace function public.invite_member(
  p_commerce_id text,
  p_name text,
  p_email text,
  p_role text
) returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_actor text;
  v_email text := lower(trim(p_email));
  v_member_id text := gen_random_uuid()::text;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  v_actor := private.owner_member_id(p_commerce_id);
  if v_actor is null then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_name is null or length(trim(p_name)) not between 1 and 100
     or v_email is null or length(v_email) > 320
     or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
     or p_role is null or p_role not in ('manager', 'staff') then
    raise exception 'Invalid invitation' using errcode = '22023';
  end if;

  insert into public.members (id, commerce_id, name, email, role, status)
    values (v_member_id, p_commerce_id, trim(p_name), v_email, p_role, 'invited');
  -- FR-03: a new member starts without any permission until the owner grants it.
  insert into public.member_permissions (member_id, commerce_id, granted_by_member_id)
    values (v_member_id, p_commerce_id, v_actor);
  insert into private.member_access_events
      (commerce_id, actor_member_id, target_member_id, action)
    values (p_commerce_id, v_actor, v_member_id, 'invited');
  return v_member_id;
end;
$$;

-- Lower-cased confirmed e-mail of the caller; invitations match only on it.
create or replace function private.confirmed_email()
returns text
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_email text;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  select lower(trim(u.email)) into v_email
  from auth.users u
  where u.id = (select auth.uid()) and u.email_confirmed_at is not null;
  if v_email is null or v_email = '' then
    raise exception 'Confirmed email required' using errcode = '22023';
  end if;
  return v_email;
end;
$$;
revoke all on function private.confirmed_email() from public, anon, authenticated;

-- Pending invitations for the caller, so each one is accepted or declined explicitly.
create or replace function public.my_invitations()
returns table (invitation_id text, commerce_id text, commerce_name text,
               member_role text, invited_at timestamptz)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_email text := private.confirmed_email();
begin
  return query
  select m.id, c.id, c.name, m.role, m.created_at
  from public.members m
  join public.commerces c on c.id = m.commerce_id
  where m.status = 'invited' and m.auth_user_id is null
    and lower(m.email) = v_email and c.status = 'active'
  order by m.created_at, m.id;
end;
$$;

-- Locks one pending invitation addressed to the caller. Unknown, foreign,
-- cancelled or already declined invitations fail alike (42501).
create or replace function private.lock_own_invitation(
  p_invitation_id text,
  out commerce_id text,
  out status text,
  out auth_user_id uuid
)
language plpgsql security definer
set search_path = ''
as $$
declare
  v_email text := private.confirmed_email();
  v_member_email text;
begin
  select m.commerce_id, m.status, m.auth_user_id, lower(m.email)
    into commerce_id, status, auth_user_id, v_member_email
  from public.members m where m.id = p_invitation_id
  for update;
  if v_member_email is distinct from v_email then
    raise exception 'Invitation not found' using errcode = '42501';
  end if;
end;
$$;
revoke all on function private.lock_own_invitation(text) from public, anon, authenticated;

create or replace function public.accept_invitation(p_invitation_id text)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_inv record;
  v_user_id uuid := (select auth.uid());
begin
  select * into v_inv from private.lock_own_invitation(p_invitation_id);
  if v_inv.status = 'active' and v_inv.auth_user_id = v_user_id then
    return v_inv.commerce_id;  -- repeated call: already accepted by this account
  end if;
  if v_inv.status <> 'invited' or v_inv.auth_user_id is not null then
    raise exception 'Invitation not found' using errcode = '42501';
  end if;
  if exists (select 1 from public.members o
             where o.commerce_id = v_inv.commerce_id and o.auth_user_id = v_user_id) then
    raise exception 'Already a member' using errcode = '23505';
  end if;
  update public.members
     set auth_user_id = v_user_id, status = 'active', updated_at = now()
   where id = p_invitation_id;
  insert into private.member_access_events
      (commerce_id, actor_member_id, target_member_id, action)
    values (v_inv.commerce_id, p_invitation_id, p_invitation_id, 'accepted');
  return v_inv.commerce_id;
end;
$$;

-- Declining keeps the row as disabled, so the owner sees it and may invite again.
create or replace function public.decline_invitation(p_invitation_id text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_inv record;
begin
  select * into v_inv from private.lock_own_invitation(p_invitation_id);
  if v_inv.status <> 'invited' or v_inv.auth_user_id is not null then
    raise exception 'Invitation not found' using errcode = '42501';
  end if;
  update public.members set status = 'disabled', updated_at = now()
   where id = p_invitation_id;
  insert into private.member_access_events
      (commerce_id, actor_member_id, target_member_id, action)
    values (v_inv.commerce_id, p_invitation_id, p_invitation_id, 'declined');
end;
$$;

create or replace function public.set_member_permission(
  p_member_id text,
  p_permission text,
  p_granted boolean
) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_target record;
  v_changed integer;
begin
  select * into v_target from private.lock_managed_member(p_member_id);
  if p_granted is null or p_permission is null or p_permission not in (
       'view_reviews', 'write_responses', 'publish_responses',
       'edit_responses', 'delete_responses', 'configure_automation') then
    raise exception 'Invalid permission' using errcode = '22023';
  end if;

  insert into public.member_permissions (member_id, commerce_id)
    values (p_member_id, v_target.commerce_id)
    on conflict (member_id) do nothing;
  -- The column name comes only from the allow-list above.
  execute format('update public.member_permissions set %1$I = $1,
      granted_by_member_id = $2, updated_at = now()
    where member_id = $3 and %1$I is distinct from $1', 'can_' || p_permission)
    using p_granted, v_target.actor_member_id, p_member_id;
  get diagnostics v_changed = row_count;
  if v_changed > 0 then
    insert into private.member_access_events
        (commerce_id, actor_member_id, target_member_id, action, permission)
      values (v_target.commerce_id, v_target.actor_member_id, p_member_id,
              case when p_granted then 'permission_granted' else 'permission_revoked' end,
              p_permission);
  end if;
end;
$$;

-- Disabling removes access at once (RLS requires an active member) and keeps
-- the grants; enabling a member that never joined returns it to the invitation.
create or replace function public.set_member_enabled(p_member_id text, p_enabled boolean)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_target record;
begin
  select * into v_target from private.lock_managed_member(p_member_id);
  if p_enabled is null then
    raise exception 'Invalid status' using errcode = '22023';
  end if;
  if (v_target.status = 'disabled') = not p_enabled then
    return;
  end if;
  update public.members
     set status = case when not p_enabled then 'disabled'
                       when auth_user_id is null then 'invited' else 'active' end,
         updated_at = now()
   where id = p_member_id;
  insert into private.member_access_events
      (commerce_id, actor_member_id, target_member_id, action)
    values (v_target.commerce_id, v_target.actor_member_id, p_member_id,
            case when p_enabled then 'enabled' else 'disabled' end);
end;
$$;

revoke all on function public.invite_member(text, text, text, text),
  public.my_invitations(), public.accept_invitation(text), public.decline_invitation(text),
  public.set_member_permission(text, text, boolean), public.set_member_enabled(text, boolean)
  from public, anon;
grant execute on function public.invite_member(text, text, text, text),
  public.my_invitations(), public.accept_invitation(text), public.decline_invitation(text),
  public.set_member_permission(text, text, boolean), public.set_member_enabled(text, boolean)
  to authenticated;

-- FR-02 / NFR-06: names, e-mails and grants of the team are personal data, and
-- none of the six permissions covers seeing the team. Until the team defines
-- such a rule, only the active owner reads the team; an active member reads
-- only its own row (role and grants). Replaces the 01-08 read policies.
create or replace function private.is_commerce_owner(p_commerce_id text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select private.owner_member_id(p_commerce_id) is not null;
$$;
revoke all on function private.is_commerce_owner(text) from public, anon;
grant execute on function private.is_commerce_owner(text) to authenticated;

drop policy if exists members_team_read on public.members;
create policy members_owner_or_self_read on public.members for select to authenticated
  using ((select private.is_commerce_owner(commerce_id))
         or (auth_user_id = (select auth.uid()) and status = 'active'));
drop policy if exists permissions_team_read on public.member_permissions;
create policy permissions_owner_or_self_read on public.member_permissions
  for select to authenticated
  using ((select private.is_commerce_owner(commerce_id))
         or exists (select 1 from public.members m
                    where m.commerce_id = member_permissions.commerce_id
                      and m.id = member_permissions.member_id
                      and m.auth_user_id = (select auth.uid()) and m.status = 'active'));
