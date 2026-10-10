-- Link-only access and admins. Run this after 20260930000000_family_tree.sql.
--
-- Personal links. Every card can have one secret link (/k/<token>). Opening it signs that
-- device in as the card's own account, so the same person can use a phone and a tablet, and
-- can get back in after losing a phone. The app's server does the sign-in with the service
-- key; nothing about the links is readable from the browser.
--
-- Admins. The first person to join is the admin (they set the tree up). Admins can pause
-- the invite link, replace it, see and remove members, delete any card or connection, and
-- make other members admins.
--
-- Who can get a card's personal link:
--   * your own card: you
--   * a card nobody has opened yet: any member while joining is open (this is how a relative
--     who would never fill in a form is brought in); only admins while joining is paused
--   * a card someone else already uses: admins only, and nobody but the owner if the owner
--     is an admin or signs in with a real email

-- ---------------------------------------------------------------------------
-- Admins and the joining switch
-- ---------------------------------------------------------------------------

alter table public.members add column is_admin boolean not null default false;
alter table public.family add column joining_open boolean not null default true;

-- If people joined before this file was run, the earliest of them set the tree up.
update public.members set is_admin = true
where user_id = (select user_id from public.members order by joined_at limit 1)
  and not exists (select 1 from public.members where is_admin);

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.members where user_id = auth.uid() and is_admin);
$$;

-- Replaces the first version: respects a paused invite link, and makes the first person in
-- the admin.
create or replace function public.join_family(code text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return false;
  end if;
  if exists (select 1 from public.members where user_id = auth.uid()) then
    return true;
  end if;
  if not exists (select 1 from public.family where join_code = code and joining_open) then
    return false;
  end if;
  insert into public.members (user_id, is_admin)
  values (auth.uid(), not exists (select 1 from public.members))
  on conflict do nothing;
  return true;
end;
$$;

-- Lets the invite page say "joining is paused" instead of offering a button that fails.
create function public.invite_is_open(code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select joining_open from public.family where join_code = code), false);
$$;

-- ---------------------------------------------------------------------------
-- Personal links
-- ---------------------------------------------------------------------------

create table public.card_links (
  person_id uuid primary key references public.people (id) on delete cascade,
  token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now()
);

-- Who has been shown which link, so that removing someone can cancel every link they hold.
create table public.card_link_fetches (
  person_id uuid not null references public.people (id) on delete cascade,
  user_id uuid not null,
  fetched_at timestamptz not null default now(),
  primary key (person_id, user_id)
);

alter table public.card_links enable row level security;
alter table public.card_link_fetches enable row level security;
-- No policies: browsers never read these tables directly.
revoke all on public.card_links, public.card_link_fetches from anon, authenticated;
grant select, insert, update, delete on public.card_links to service_role;
-- The server signs people in and attaches them to their card.
grant select, insert, update, delete on public.people, public.members to service_role;
grant select on public.family to service_role;

create function public.card_link_token(person uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
  owner_email text;
  result text;
begin
  if not public.is_member() then
    raise exception 'Only family members can do this' using errcode = 'insufficient_privilege';
  end if;

  select p.owner_id into owner from public.people p where p.id = person;
  if not found then
    raise exception 'That card no longer exists' using errcode = 'no_data_found';
  end if;

  if owner is null then
    if not public.is_admin() and not exists (select 1 from public.family where joining_open) then
      raise exception 'Joining is paused, so only an admin can send links' using errcode = 'insufficient_privilege';
    end if;
  elsif owner <> auth.uid() then
    if not public.is_admin() then
      raise exception 'This card is already in use, so only an admin can get its link' using errcode = 'insufficient_privilege';
    end if;
    -- Opening an admin's card would hand over the admin controls.
    if exists (select 1 from public.members m where m.user_id = owner and m.is_admin) then
      raise exception 'This card belongs to an admin' using errcode = 'insufficient_privilege';
    end if;
    select u.email into owner_email from auth.users u where u.id = owner;
    -- Link-only accounts get a placeholder address ending in .invalid (see lib/linkAccounts.ts).
    if owner_email is not null and owner_email not like '%@family-tree.invalid' then
      raise exception 'This card is protected by email sign-in' using errcode = 'insufficient_privilege';
    end if;
  end if;

  insert into public.card_links (person_id) values (person) on conflict (person_id) do nothing;
  insert into public.card_link_fetches (person_id, user_id) values (person, auth.uid()) on conflict do nothing;
  select l.token into result from public.card_links l where l.person_id = person;
  return result;
end;
$$;

revoke execute on function public.card_link_token(uuid) from public, anon;
grant execute on function public.card_link_token(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- What admins can do
-- ---------------------------------------------------------------------------

create function public.set_joining_open(open boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only an admin can do this' using errcode = 'insufficient_privilege';
  end if;
  update public.family set joining_open = open where true;
end;
$$;

-- The old invite link stops working at once. People who already joined keep access.
create function public.replace_join_code()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  result text;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can do this' using errcode = 'insufficient_privilege';
  end if;
  update public.family
    set join_code = substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)
    where true
    returning join_code into result;
  return result;
end;
$$;

create function public.set_member_admin(member uuid, admin boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only an admin can do this' using errcode = 'insufficient_privilege';
  end if;
  if not admin and not exists (select 1 from public.members where is_admin and user_id <> member) then
    raise exception 'The tree needs at least one admin' using errcode = 'check_violation';
  end if;
  update public.members set is_admin = admin where user_id = member;
end;
$$;

-- Takes away someone's access on every device. Their card stays on the tree, unowned.
-- Their own personal link and every link they were ever shown are cancelled, so they
-- cannot walk back in with a saved one.
create function public.remove_member(member uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only an admin can do this' using errcode = 'insufficient_privilege';
  end if;
  if member = auth.uid() then
    raise exception 'You cannot remove yourself' using errcode = 'check_violation';
  end if;
  delete from public.card_links
    where person_id in (select id from public.people where owner_id = member)
       or person_id in (select person_id from public.card_link_fetches where user_id = member);
  delete from public.card_link_fetches where user_id = member;
  update public.people set owner_id = null where owner_id = member;
  delete from public.members where user_id = member;
end;
$$;

-- The member list for the admin page. Email is only filled in for people who sign in
-- with one; people who joined by link have none.
create function public.admin_members()
returns table (user_id uuid, joined_at timestamptz, is_admin boolean, email text, card_id uuid, card_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only an admin can do this' using errcode = 'insufficient_privilege';
  end if;
  return query
    select m.user_id, m.joined_at, m.is_admin,
           case when u.email like '%@family-tree.invalid' then null else u.email::text end,
           p.id, p.full_name
    from public.members m
    left join auth.users u on u.id = m.user_id
    left join lateral (
      select pp.id, pp.full_name from public.people pp where pp.owner_id = m.user_id order by pp.created_at limit 1
    ) p on true
    order by m.joined_at desc;
end;
$$;

revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.set_joining_open(boolean) from public, anon;
revoke execute on function public.replace_join_code() from public, anon;
revoke execute on function public.set_member_admin(uuid, boolean) from public, anon;
revoke execute on function public.remove_member(uuid) from public, anon;
revoke execute on function public.admin_members() from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.set_joining_open(boolean) to authenticated;
grant execute on function public.replace_join_code() to authenticated;
grant execute on function public.set_member_admin(uuid, boolean) to authenticated;
grant execute on function public.remove_member(uuid) to authenticated;
grant execute on function public.admin_members() to authenticated;
grant execute on function public.invite_is_open(text) to anon, authenticated;

create policy "admins delete any card" on public.people
  for delete to authenticated using ((select public.is_admin()));

create policy "admins remove any connection" on public.relationships
  for delete to authenticated using ((select public.is_admin()));
