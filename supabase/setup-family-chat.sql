create schema if not exists ninaivu_private;
revoke all on schema ninaivu_private from public, anon;
grant usage on schema ninaivu_private to authenticated;

create table if not exists public.ninaivu_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 60),
  owner_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now()
);
create table if not exists public.ninaivu_group_members (
  group_id uuid not null references public.ninaivu_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 1 and 50),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create table if not exists public.ninaivu_messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.ninaivu_groups(id) on delete cascade,
  sender_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create table if not exists ninaivu_private.invites (
  code uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.ninaivu_groups(id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '24 hours'),
  used_at timestamptz
);
create index if not exists ninaivu_members_user_idx on public.ninaivu_group_members(user_id);
create index if not exists ninaivu_messages_group_time_idx on public.ninaivu_messages(group_id, created_at desc);
alter table public.ninaivu_groups enable row level security;
alter table public.ninaivu_group_members enable row level security;
alter table public.ninaivu_messages enable row level security;
alter table ninaivu_private.invites enable row level security;
revoke all on public.ninaivu_groups, public.ninaivu_group_members, public.ninaivu_messages, ninaivu_private.invites from public, anon, authenticated;
grant select on public.ninaivu_groups, public.ninaivu_group_members, public.ninaivu_messages to authenticated;
grant insert (id, name, owner_id) on public.ninaivu_groups to authenticated;
grant insert (group_id, user_id, display_name) on public.ninaivu_group_members to authenticated;
grant insert (group_id, sender_id, body) on public.ninaivu_messages to authenticated;
grant delete on public.ninaivu_group_members to authenticated;

create or replace function ninaivu_private.is_member(target_group uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select auth.uid() is not null and exists (
    select 1 from public.ninaivu_group_members m where m.group_id = target_group and m.user_id = auth.uid()
  );
$$;
create or replace function ninaivu_private.is_owner(target_group uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select auth.uid() is not null and exists (
    select 1 from public.ninaivu_groups g where g.id = target_group and g.owner_id = auth.uid()
  );
$$;
revoke all on function ninaivu_private.is_member(uuid), ninaivu_private.is_owner(uuid) from public, anon, authenticated;
grant execute on function ninaivu_private.is_member(uuid), ninaivu_private.is_owner(uuid) to authenticated;
drop policy if exists ninaivu_group_read on public.ninaivu_groups;
create policy ninaivu_group_read on public.ninaivu_groups for select to authenticated
using (owner_id = (select auth.uid()) or ninaivu_private.is_member(id));
drop policy if exists ninaivu_group_create on public.ninaivu_groups;
create policy ninaivu_group_create on public.ninaivu_groups for insert to authenticated with check (owner_id = (select auth.uid()));
drop policy if exists ninaivu_member_read on public.ninaivu_group_members;
create policy ninaivu_member_read on public.ninaivu_group_members for select to authenticated using (ninaivu_private.is_member(group_id));
drop policy if exists ninaivu_owner_join on public.ninaivu_group_members;
create policy ninaivu_owner_join on public.ninaivu_group_members for insert to authenticated
with check (user_id = (select auth.uid()) and ninaivu_private.is_owner(group_id));
drop policy if exists ninaivu_member_leave on public.ninaivu_group_members;
create policy ninaivu_member_leave on public.ninaivu_group_members for delete to authenticated
using ((user_id = (select auth.uid()) and not ninaivu_private.is_owner(group_id)) or
  (ninaivu_private.is_owner(group_id) and user_id <> (select auth.uid())));
drop policy if exists ninaivu_message_read on public.ninaivu_messages;
create policy ninaivu_message_read on public.ninaivu_messages for select to authenticated using (ninaivu_private.is_member(group_id));
drop policy if exists ninaivu_message_send on public.ninaivu_messages;
create policy ninaivu_message_send on public.ninaivu_messages for insert to authenticated
with check (sender_id = (select auth.uid()) and ninaivu_private.is_member(group_id));

create or replace function public.ninaivu_create_group(group_name text, member_name text)
returns uuid language plpgsql security invoker set search_path = ''
as $$
declare new_group uuid := gen_random_uuid();
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  insert into public.ninaivu_groups(id, name, owner_id) values (new_group, trim(group_name), auth.uid());
  insert into public.ninaivu_group_members(group_id, user_id, display_name) values (new_group, auth.uid(), trim(member_name));
  return new_group;
end;
$$;
create or replace function ninaivu_private.create_invite(target_group uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare new_code uuid;
begin
  if not ninaivu_private.is_owner(target_group) or not ninaivu_private.is_member(target_group) then
    raise exception 'Only the group owner can invite members';
  end if;
  insert into ninaivu_private.invites(group_id) values (target_group) returning code into new_code;
  return new_code;
end;
$$;
create or replace function public.ninaivu_create_invite(target_group uuid)
returns uuid language sql security invoker set search_path = ''
as $$ select ninaivu_private.create_invite(target_group); $$;
create or replace function ninaivu_private.join_group(invite_code uuid, member_name text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare target_group uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if member_name is null or char_length(trim(member_name)) not between 1 and 50 then raise exception 'Enter a display name'; end if;
  select i.group_id into target_group
    from ninaivu_private.invites i where i.code = invite_code and i.used_at is null and i.expires_at > now() for update;
  if target_group is null then raise exception 'Invite is invalid, used or expired'; end if;
  insert into public.ninaivu_group_members(group_id,user_id,display_name)
    values (target_group,auth.uid(),trim(member_name)) on conflict (group_id,user_id) do nothing;
  update ninaivu_private.invites set used_at = now() where code = invite_code;
  return target_group;
end;
$$;
create or replace function public.ninaivu_join_group(invite_code uuid, member_name text)
returns uuid language sql security invoker set search_path = ''
as $$ select ninaivu_private.join_group(invite_code, member_name); $$;
revoke all on function public.ninaivu_create_group(text,text), public.ninaivu_create_invite(uuid), public.ninaivu_join_group(uuid,text),
  ninaivu_private.create_invite(uuid), ninaivu_private.join_group(uuid,text) from public, anon, authenticated;
grant execute on function public.ninaivu_create_group(text,text), public.ninaivu_create_invite(uuid), public.ninaivu_join_group(uuid,text),
  ninaivu_private.create_invite(uuid), ninaivu_private.join_group(uuid,text) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'ninaivu_messages') then
    alter publication supabase_realtime add table public.ninaivu_messages;
  end if;
end;
$$;
