-- FR-04 / T-029. As concessões explícitas e o convite são uma transação.
create function public.invite_with_permissions(p_commerce_id text, p_name text,
  p_email text, p_role text, p_permissions text[]) returns text
language plpgsql security invoker set search_path = '' as $$
declare
  member text;
  permission text;
begin
  member := public.invite_member(p_commerce_id, p_name, p_email, p_role);
  foreach permission in array p_permissions loop
    perform public.set_member_permission(member, permission, true);
  end loop;
  return member;
end;
$$;

create function public.rename_commerce(p_commerce_id text, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if private.owner_member_id(p_commerce_id) is null then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  if p_name is null or length(trim(p_name)) not between 1 and 120 then
    raise exception 'Invalid name' using errcode = '22023';
  end if;
  update public.commerces set name = trim(p_name), updated_at = now()
    where id = p_commerce_id and status = 'active';
  if not found then raise exception 'Inactive commerce'; end if;
end;
$$;

revoke all on function public.rename_commerce(text,text),
  public.invite_with_permissions(text,text,text,text,text[]) from public, anon, service_role;
grant execute on function public.rename_commerce(text,text),
  public.invite_with_permissions(text,text,text,text,text[]) to authenticated;
