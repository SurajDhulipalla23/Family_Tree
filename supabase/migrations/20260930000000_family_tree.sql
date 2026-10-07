-- Family tree schema.
--
-- Access model ("open contribution"):
--   * One family per deployment. Anyone who signs in and opens the secret
--     join link (/join/<join_code>) becomes a member. Members can share the
--     link onward; there is no admin.
--   * Members see every card and relationship.
--   * Each signed-in person owns at most one card (their own). Cards added for
--     relatives who are not on the app (grandparents, kids, ...) are unclaimed:
--     any member can edit them, and the real person can later claim them.
--   * A relationship can be removed by whoever added it or by the owner of
--     either card it connects.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.family (
  id int primary key default 1 check (id = 1),
  name text not null default 'Our Family' check (char_length(name) between 1 and 80),
  join_code text not null default substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)
);

insert into public.family default values;

create table public.members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now()
);

create table public.people (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid unique references auth.users (id) on delete set null,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  full_name text not null check (char_length(btrim(full_name)) between 1 and 80),
  nickname text check (char_length(nickname) <= 40),
  headline text check (char_length(headline) <= 80),
  bio text check (char_length(bio) <= 500),
  -- Birthday parts are separate so people can give just a year (old ancestors)
  -- or just a month and day (anyone who'd rather not share their age).
  birth_year int check (birth_year between 1500 and 2100),
  birth_month int check (birth_month between 1 and 12),
  birth_day int check (birth_day between 1 and 31),
  deceased boolean not null default false,
  death_year int check (death_year between 1500 and 2100),
  location_name text check (char_length(location_name) <= 120),
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  -- Only photos uploaded to this project's storage, so a card can't embed arbitrary URLs.
  photo_url text check (char_length(photo_url) <= 500 and photo_url like 'http%/storage/v1/object/public/avatars/%'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((lat is null) = (lng is null)),
  check (death_year is null or deceased),
  check (death_year is null or birth_year is null or death_year >= birth_year),
  check (
    birth_day is null
    or (
      birth_month is not null
      -- The day must exist in that month (Feb 29 is allowed when the year is unknown).
      and birth_day <= extract(day from (make_date(coalesce(birth_year, 2000), birth_month, 1) + interval '1 month - 1 day'))
    )
  )
);

-- kind = 'parent':  person_a is a parent of person_b
-- kind = 'partner': person_a and person_b are partners (stored with person_a < person_b)
create table public.relationships (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('parent', 'partner')),
  person_a uuid not null references public.people (id) on delete cascade,
  person_b uuid not null references public.people (id) on delete cascade,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  check (person_a <> person_b),
  unique (kind, person_a, person_b)
);

create index relationships_person_a_idx on public.relationships (person_a);
create index relationships_person_b_idx on public.relationships (person_b);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create function public.people_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    -- created_by never changes, with one exception: deleting the account that created a
    -- card clears it (the foreign key's ON DELETE SET NULL arrives here as an update).
    -- Members cannot read auth.users, so a member trying to clear it gets an error.
    if not (new.created_by is null and old.created_by is not null
            and not exists (select 1 from auth.users where id = old.created_by)) then
      new.created_by := old.created_by;
    end if;
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;

create trigger people_before_write
  before insert or update on public.people
  for each row execute function public.people_before_write();

create function public.relationships_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  tmp uuid;
begin
  if new.kind = 'partner' and new.person_a > new.person_b then
    tmp := new.person_a;
    new.person_a := new.person_b;
    new.person_b := tmp;
  end if;

  if new.kind = 'parent' then
    if (select count(*) from public.relationships
        where kind = 'parent' and person_b = new.person_b) >= 2 then
      raise exception 'This person already has two parents in the tree'
        using errcode = 'check_violation';
    end if;
    if exists (select 1 from public.relationships
               where kind = 'parent' and person_a = new.person_b and person_b = new.person_a) then
      raise exception 'Someone cannot be both the parent and the child of the same person'
        using errcode = 'check_violation';
    end if;
  end if;

  return new;
end;
$$;

create trigger relationships_before_insert
  before insert on public.relationships
  for each row execute function public.relationships_before_insert();

-- ---------------------------------------------------------------------------
-- Functions
-- ---------------------------------------------------------------------------

create function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.members where user_id = auth.uid());
$$;

create function public.join_family(code text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return false;
  end if;
  if not exists (select 1 from public.family where join_code = code) then
    return false;
  end if;
  insert into public.members (user_id) values (auth.uid()) on conflict do nothing;
  return true;
end;
$$;

-- Lets the invite page greet people by family name before they sign in.
create function public.invite_info(code text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select name from public.family where join_code = code;
$$;

revoke execute on function public.is_member() from public, anon;
revoke execute on function public.join_family(text) from public, anon;
grant execute on function public.is_member() to authenticated;
grant execute on function public.join_family(text) to authenticated;
grant execute on function public.invite_info(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.family enable row level security;
alter table public.members enable row level security;
alter table public.people enable row level security;
alter table public.relationships enable row level security;

revoke all on public.family, public.members, public.people, public.relationships from anon;
grant select on public.family, public.members to authenticated;
grant select, insert, update, delete on public.people, public.relationships to authenticated;

create policy "members read family" on public.family
  for select to authenticated using ((select public.is_member()));

create policy "members read members" on public.members
  for select to authenticated using ((select public.is_member()));

create policy "members read people" on public.people
  for select to authenticated using ((select public.is_member()));

create policy "members add people" on public.people
  for insert to authenticated
  with check (
    (select public.is_member())
    and created_by = (select auth.uid())
    and (owner_id is null or owner_id = (select auth.uid()))
  );

create policy "edit own or unclaimed people" on public.people
  for update to authenticated
  using (
    (select public.is_member())
    and (owner_id is null or owner_id = (select auth.uid()))
  )
  with check (owner_id is null or owner_id = (select auth.uid()));

create policy "delete own or self-added unclaimed people" on public.people
  for delete to authenticated
  using (
    owner_id = (select auth.uid())
    or (owner_id is null and created_by = (select auth.uid()))
  );

create policy "members read relationships" on public.relationships
  for select to authenticated using ((select public.is_member()));

create policy "members add relationships" on public.relationships
  for insert to authenticated
  with check ((select public.is_member()) and created_by = (select auth.uid()));

create policy "remove relationships you added or that involve you" on public.relationships
  for delete to authenticated
  using (
    created_by = (select auth.uid())
    or exists (
      select 1 from public.people p
      where p.id in (person_a, person_b) and p.owner_id = (select auth.uid())
    )
  );

-- ---------------------------------------------------------------------------
-- Photo storage: public-read bucket, members write into their own folder
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "members upload photos to own folder" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (select public.is_member())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "members delete own photos" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ---------------------------------------------------------------------------
-- Live updates: new cards show up for everyone without a reload
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.people, public.relationships;
