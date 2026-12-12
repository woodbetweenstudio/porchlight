-- Porchlight schema: circles (a church, block club or mutual-aid group), their members,
-- the neighbors they look after, check-in rounds started when severe weather hits,
-- and each check-in. Every table: grants + RLS + one policy per operation.
-- Membership checks live in a private schema (not served by the Data API) as narrow,
-- read-only SECURITY DEFINER helpers so policies on circle_members don't recurse.

create schema if not exists private;

create table public.circles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  area_label text not null default '',
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  join_code text not null default upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  created_by text not null default auth.uid() references auth."user"(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index circles_created_by_idx on public.circles (created_by);

create table public.circle_members (
  circle_id uuid not null references public.circles(id) on delete cascade,
  user_id text not null default auth.uid() references auth."user"(id) on delete cascade,
  role text not null default 'volunteer' check (role in ('coordinator', 'volunteer')),
  display_name text not null default '' check (char_length(display_name) <= 60),
  join_code text,
  joined_at timestamptz not null default now(),
  primary key (circle_id, user_id)
);
create index circle_members_user_idx on public.circle_members (user_id);

create table public.neighbors (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  address text not null default '',
  phone text not null default '',
  needs text[] not null default '{}',
  notes text not null default '' check (char_length(notes) <= 500),
  created_by text not null default auth.uid(),
  created_at timestamptz not null default now()
);
create index neighbors_circle_idx on public.neighbors (circle_id);

create table public.rounds (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles(id) on delete cascade,
  hazard text not null check (hazard in ('tornado','heat','winter','flood','power','storm','general')),
  alert_event text,
  started_by text not null default auth.uid(),
  started_at timestamptz not null default now(),
  closed_at timestamptz
);
create index rounds_circle_idx on public.rounds (circle_id);

create table public.checkins (
  id bigint generated always as identity primary key,
  round_id uuid not null references public.rounds(id) on delete cascade,
  neighbor_id uuid not null references public.neighbors(id) on delete cascade,
  status text not null check (status in ('safe','needs_help','no_answer')),
  note text not null default '' check (char_length(note) <= 300),
  checked_by text not null default auth.uid(),
  checked_by_name text not null default '',
  checked_at timestamptz not null default now()
);
create index checkins_round_idx on public.checkins (round_id);
create index checkins_checked_by_idx on public.checkins (checked_by);

-- Helpers -------------------------------------------------------------------
create function private.is_member(c uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.circle_members m
                 where m.circle_id = c and m.user_id = (select auth.uid()));
$$;
create function private.is_coordinator(c uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.circle_members m
                 where m.circle_id = c and m.user_id = (select auth.uid()) and m.role = 'coordinator');
$$;
create function private.is_creator(c uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.circles x where x.id = c and x.created_by = (select auth.uid()));
$$;
create function private.code_matches(c uuid, code text) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.circles x where x.id = c and x.join_code = upper(coalesce(code, '')));
$$;
revoke all on function private.is_member(uuid), private.is_coordinator(uuid), private.is_creator(uuid), private.code_matches(uuid, text) from public;
grant usage on schema private to authenticated;
grant execute on function private.is_member(uuid), private.is_coordinator(uuid), private.is_creator(uuid), private.code_matches(uuid, text) to authenticated;

-- circles -------------------------------------------------------------------
alter table public.circles enable row level security;
create policy "circles_select_members" on public.circles for select to authenticated
  using (created_by = (select auth.uid()) or private.is_member(id));
create policy "circles_insert_self" on public.circles for insert to authenticated
  with check (created_by = (select auth.uid()));
create policy "circles_update_coordinator" on public.circles for update to authenticated
  using (private.is_coordinator(id)) with check (private.is_coordinator(id));
create policy "circles_delete_creator" on public.circles for delete to authenticated
  using (created_by = (select auth.uid()));
grant select, delete on public.circles to authenticated;
grant insert (name, area_label, lat, lon) on public.circles to authenticated;
grant update (name, area_label, lat, lon) on public.circles to authenticated;

-- circle_members --------------------------------------------------------------
alter table public.circle_members enable row level security;
create policy "members_select_same_circle" on public.circle_members for select to authenticated
  using (user_id = (select auth.uid()) or private.is_member(circle_id));
create policy "members_insert_self" on public.circle_members for insert to authenticated
  with check (
    user_id = (select auth.uid()) and (
      (role = 'coordinator' and private.is_creator(circle_id))
      or (role = 'volunteer' and private.code_matches(circle_id, join_code))
    )
  );
create policy "members_update_self_name" on public.circle_members for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "members_delete_self_or_coordinator" on public.circle_members for delete to authenticated
  using (user_id = (select auth.uid()) or private.is_coordinator(circle_id));
grant select, delete on public.circle_members to authenticated;
grant insert (circle_id, role, display_name, join_code) on public.circle_members to authenticated;
grant update (display_name) on public.circle_members to authenticated;

-- neighbors -----------------------------------------------------------------
alter table public.neighbors enable row level security;
create policy "neighbors_select_members" on public.neighbors for select to authenticated
  using (private.is_member(circle_id));
create policy "neighbors_insert_members" on public.neighbors for insert to authenticated
  with check (private.is_member(circle_id) and created_by = (select auth.uid()));
create policy "neighbors_update_members" on public.neighbors for update to authenticated
  using (private.is_member(circle_id)) with check (private.is_member(circle_id));
create policy "neighbors_delete_coordinator" on public.neighbors for delete to authenticated
  using (private.is_coordinator(circle_id));
grant select, delete on public.neighbors to authenticated;
grant insert (circle_id, name, address, phone, needs, notes) on public.neighbors to authenticated;
grant update (name, address, phone, needs, notes) on public.neighbors to authenticated;

-- rounds --------------------------------------------------------------------
alter table public.rounds enable row level security;
create policy "rounds_select_members" on public.rounds for select to authenticated
  using (private.is_member(circle_id));
create policy "rounds_insert_members" on public.rounds for insert to authenticated
  with check (private.is_member(circle_id) and started_by = (select auth.uid()));
create policy "rounds_update_members" on public.rounds for update to authenticated
  using (private.is_member(circle_id)) with check (private.is_member(circle_id));
create policy "rounds_delete_coordinator" on public.rounds for delete to authenticated
  using (private.is_coordinator(circle_id));
grant select, delete on public.rounds to authenticated;
grant insert (circle_id, hazard, alert_event) on public.rounds to authenticated;
grant update (closed_at) on public.rounds to authenticated;

-- checkins ------------------------------------------------------------------
alter table public.checkins enable row level security;
create policy "checkins_select_members" on public.checkins for select to authenticated
  using (exists (select 1 from public.rounds r where r.id = round_id and private.is_member(r.circle_id)));
create policy "checkins_insert_members" on public.checkins for insert to authenticated
  with check (
    checked_by = (select auth.uid())
    and exists (select 1 from public.rounds r where r.id = round_id and r.closed_at is null and private.is_member(r.circle_id))
    and exists (select 1 from public.neighbors n join public.rounds r on r.circle_id = n.circle_id
                where n.id = neighbor_id and r.id = round_id)
  );
create policy "checkins_update_own" on public.checkins for update to authenticated
  using (checked_by = (select auth.uid())) with check (checked_by = (select auth.uid()));
create policy "checkins_delete_own" on public.checkins for delete to authenticated
  using (checked_by = (select auth.uid()));
grant select, delete on public.checkins to authenticated;
grant insert (round_id, neighbor_id, status, note, checked_by_name) on public.checkins to authenticated;
grant update (status, note) on public.checkins to authenticated;
