-- Apply after the cloud library migration. Only the API service role may call
-- this function. The API supplies the user ID from a verified Auth token.
create table if not exists public.library_groups (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.library_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  owner_id uuid not null references public.library_groups(owner_id) on delete cascade,
  joined_at timestamptz not null default now(),
  check (user_id <> owner_id)
);
create table if not exists public.library_invites (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.library_groups(owner_id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(owner_id, recipient_id),
  check (owner_id <> recipient_id)
);
alter table public.library_groups enable row level security;
alter table public.library_members enable row level security;
alter table public.library_invites enable row level security;
revoke all on public.library_groups, public.library_members, public.library_invites from anon, authenticated;
grant all on public.library_groups, public.library_members, public.library_invites to service_role;

create or replace function public.library_group_action(
  p_user uuid, p_library boolean, p_action text, p_email text default null, p_id uuid default null
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  recipient uuid;
  owner uuid;
  result jsonb;
begin
  -- Serialize membership changes so simultaneous accepts cannot join two groups.
  perform pg_advisory_xact_lock(73920541);
  if p_library and p_action = 'invite' and not exists (select 1 from library_members where user_id = p_user) then
    insert into library_groups(owner_id) values (p_user) on conflict do nothing;
  end if;
  if p_action = 'invite' then
    if not p_library or not exists (select 1 from library_groups where owner_id = p_user)
       or exists (select 1 from library_members where user_id = p_user) then
      raise exception 'Only library group admins can invite members';
    end if;
    select id into recipient from auth.users
      where lower(email) = lower(trim(p_email)) and email_confirmed_at is not null limit 1;
    if recipient is null or recipient = p_user then
      raise exception 'Enter the email of another verified Sailing Books account';
    end if;
    if exists (select 1 from library_members where user_id = recipient)
       or exists (select 1 from library_groups where owner_id = recipient) then
      raise exception 'This account already belongs to or manages a group';
    end if;
    insert into library_invites(owner_id, recipient_id) values (p_user, recipient)
      on conflict (owner_id, recipient_id) do nothing;
  elsif p_action in ('accept', 'decline') then
    select owner_id into owner from library_invites where id = p_id and recipient_id = p_user;
    if owner is null then raise exception 'Invitation not found'; end if;
    if p_action = 'accept' then
      if exists (select 1 from library_members where user_id = p_user)
         or exists (select 1 from library_groups where owner_id = p_user) then
        raise exception 'This account already belongs to or manages a group';
      end if;
      insert into library_members(user_id, owner_id) values (p_user, owner);
      delete from library_invites where recipient_id = p_user;
    else
      delete from library_invites where id = p_id;
    end if;
  elsif p_action = 'remove' then
    delete from library_members where owner_id = p_user and user_id = p_id;
    delete from library_invites where owner_id = p_user and id = p_id;
  elsif p_action <> 'list' then
    raise exception 'Unknown group action';
  end if;
  select owner_id into owner from library_members where user_id = p_user;
  result := jsonb_build_object(
    'ownerId', owner,
    'isAdmin', p_library and owner is null,
    'members', coalesce((select jsonb_agg(jsonb_build_object('id', u.id, 'email', u.email))
      from library_members m join auth.users u on u.id = m.user_id where m.owner_id = p_user), '[]'::jsonb),
    'sent', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'email', u.email))
      from library_invites i join auth.users u on u.id = i.recipient_id where i.owner_id = p_user), '[]'::jsonb),
    'received', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'email', u.email))
      from library_invites i join auth.users u on u.id = i.owner_id where i.recipient_id = p_user), '[]'::jsonb)
  );
  return result;
end;
$$;
revoke all on function public.library_group_action(uuid,boolean,text,text,uuid) from public, anon, authenticated;
grant execute on function public.library_group_action(uuid,boolean,text,text,uuid) to service_role;
