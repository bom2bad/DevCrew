-- CampusCrew — PostgreSQL schema for Supabase
-- Run in Supabase SQL editor. Matches src/lib/types.ts one-to-one.

create extension if not exists "pgcrypto";

-- ---------- Types ----------
create type team_role      as enum ('owner', 'admin', 'member');
create type task_status    as enum ('todo', 'doing', 'review', 'done');
create type task_priority  as enum ('low', 'medium', 'high');
create type project_status as enum ('active', 'paused', 'done');

-- ---------- Tables ----------
create table profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  username   text not null check (char_length(username) between 2 and 30),
  email      text not null unique,
  avatar_url text,
  title      text check (char_length(title) <= 40), -- position in the crew, e.g. 'Developer'
  created_at timestamptz not null default now()
);

create table teams (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 3 and 60),
  description text not null default '',
  owner_id    uuid not null references profiles (id),
  created_at  timestamptz not null default now()
);

create table team_members (
  id      uuid primary key default gen_random_uuid(),
  team_id uuid not null references teams (id) on delete cascade,
  user_id uuid not null references profiles (id) on delete cascade,
  role    team_role not null default 'member',
  unique (team_id, user_id)
);

create table projects (
  id          uuid primary key default gen_random_uuid(),
  team_id     uuid not null references teams (id) on delete cascade,
  name        text not null check (char_length(name) between 3 and 80),
  description text not null default '',
  status      project_status not null default 'active',
  deadline    date not null,
  created_at  timestamptz not null default now()
);

create table tasks (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects (id) on delete cascade,
  assignee_id uuid references profiles (id) on delete set null,
  title       text not null check (char_length(title) between 3 and 120),
  description text not null default '',
  status      task_status not null default 'todo',
  priority    task_priority not null default 'medium',
  due_date     date not null,
  created_at   timestamptz not null default now(),
  completed_at timestamptz -- set when status becomes 'done', cleared when reopened (trigger below)
);

create table comments (
  id         uuid primary key default gen_random_uuid(),
  task_id    uuid not null references tasks (id) on delete cascade,
  user_id    uuid not null references profiles (id) on delete cascade,
  content    text not null check (char_length(content) between 1 and 500),
  created_at timestamptz not null default now()
);

create table activity_logs (
  id         uuid primary key default gen_random_uuid(),
  team_id    uuid not null references teams (id) on delete cascade,
  actor_id   uuid not null references profiles (id) on delete cascade,
  action     text not null,
  target     text not null,
  meta       text,
  created_at timestamptz not null default now()
);

-- Private one-to-one chat. Not tied to a team, but you can only start one
-- with someone you share a team with (enforced in the insert policy).
create table direct_messages (
  id           uuid primary key default gen_random_uuid(),
  sender_id    uuid not null references profiles (id) on delete cascade,
  recipient_id uuid not null references profiles (id) on delete cascade,
  body         text not null check (char_length(body) between 1 and 2000),
  created_at   timestamptz not null default now(),
  read_at      timestamptz,
  check (sender_id <> recipient_id)
);

-- Keep completed_at in step with status, whoever updates the row.
create or replace function set_completed_at() returns trigger language plpgsql as $$
begin
  if new.status = 'done' and (tg_op = 'INSERT' or old.status <> 'done') then
    new.completed_at := now();
  elsif new.status <> 'done' then
    new.completed_at := null;
  end if;
  return new;
end $$;
create trigger tasks_completed_at before insert or update of status on tasks
  for each row execute function set_completed_at();

-- Indexes for the queries the app actually runs
create index on team_members (user_id);
create index on projects (team_id);
create index on tasks (project_id, status);
create index on tasks (assignee_id, due_date);
create index on tasks (project_id, completed_at desc) where status = 'done'; -- "งานที่เสร็จแล้ว" tab
create index on comments (task_id);
create index on activity_logs (team_id, created_at desc);
create index on direct_messages (sender_id, recipient_id, created_at);
create index on direct_messages (recipient_id) where read_at is null; -- unread badge

-- ---------- Helper functions (security definer avoids RLS recursion) ----------
create or replace function is_member(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from team_members where team_id = t and user_id = auth.uid());
$$;

create or replace function is_manager(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from team_members where team_id = t and user_id = auth.uid() and role in ('owner', 'admin'));
$$;

create or replace function team_of_project(p uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select team_id from projects where id = p;
$$;

create or replace function team_of_task(k uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select p.team_id from tasks t join projects p on p.id = t.project_id where t.id = k;
$$;

create or replace function shares_team(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from team_members a join team_members b on a.team_id = b.team_id
    where a.user_id = auth.uid() and b.user_id = other
  );
$$;

-- ---------- Row Level Security ----------
alter table profiles      enable row level security;
alter table teams         enable row level security;
alter table team_members  enable row level security;
alter table projects      enable row level security;
alter table tasks         enable row level security;
alter table comments      enable row level security;
alter table activity_logs enable row level security;
alter table direct_messages enable row level security;

-- profiles: anyone signed in can look people up (needed for invites); only edit yourself
create policy "profiles read"   on profiles for select to authenticated using (true);
create policy "profiles update" on profiles for update to authenticated using (id = auth.uid());

-- teams: members read; anyone creates (as owner); owner updates/deletes
create policy "teams read"   on teams for select to authenticated using (is_member(id));
create policy "teams insert" on teams for insert to authenticated with check (owner_id = auth.uid());
create policy "teams update" on teams for update to authenticated using (owner_id = auth.uid());
create policy "teams delete" on teams for delete to authenticated using (owner_id = auth.uid());

-- team_members: members see the roster; managers invite; owner changes roles
create policy "members read"   on team_members for select to authenticated using (is_member(team_id));
create policy "members insert" on team_members for insert to authenticated
  with check (is_manager(team_id) or (user_id = auth.uid() and role = 'owner'
              and exists (select 1 from teams where id = team_id and owner_id = auth.uid())));
create policy "members update" on team_members for update to authenticated
  using (exists (select 1 from teams where id = team_id and owner_id = auth.uid()));
create policy "members delete" on team_members for delete to authenticated using (is_manager(team_id) or user_id = auth.uid());

-- projects: members read; managers write
create policy "projects read"  on projects for select to authenticated using (is_member(team_id));
create policy "projects write" on projects for all    to authenticated using (is_manager(team_id)) with check (is_manager(team_id));

-- tasks: members read/create/update; managers delete
create policy "tasks read"   on tasks for select to authenticated using (is_member(team_of_project(project_id)));
create policy "tasks insert" on tasks for insert to authenticated with check (is_member(team_of_project(project_id)));
create policy "tasks update" on tasks for update to authenticated using (is_member(team_of_project(project_id)));
create policy "tasks delete" on tasks for delete to authenticated using (is_manager(team_of_project(project_id)));

-- comments: members read; write as yourself
create policy "comments read"   on comments for select to authenticated using (is_member(team_of_task(task_id)));
create policy "comments insert" on comments for insert to authenticated with check (user_id = auth.uid() and is_member(team_of_task(task_id)));

-- activity_logs: members read; written as yourself
create policy "activity read"   on activity_logs for select to authenticated using (is_member(team_id));
create policy "activity insert" on activity_logs for insert to authenticated with check (actor_id = auth.uid() and is_member(team_id));

-- direct_messages: only the two people in the conversation can read it (team owners/admins cannot);
-- send as yourself to someone you share a team with; the recipient may only set read_at.
create policy "dm read"   on direct_messages for select to authenticated using (auth.uid() in (sender_id, recipient_id));
create policy "dm insert" on direct_messages for insert to authenticated with check (sender_id = auth.uid() and shares_team(recipient_id));
create policy "dm mark read" on direct_messages for update to authenticated using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());
revoke update on direct_messages from authenticated;
grant update (read_at) on direct_messages to authenticated;
