-- DevCrew — PostgreSQL schema for Supabase
-- Run in Supabase SQL editor. Matches src/lib/types.ts one-to-one.

create extension if not exists "pgcrypto";

-- ---------- Types ----------
create type team_role      as enum ('owner', 'admin', 'member');
create type task_status    as enum ('todo', 'doing', 'review', 'done');
create type task_priority  as enum ('low', 'medium', 'high');
create type project_status as enum ('active', 'paused', 'done');
create type review_status  as enum ('submitted', 'in_review', 'revision_requested', 'approved');

-- ---------- Tables ----------
create table profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  username   text not null check (char_length(username) between 2 and 30),
  email      text not null unique,
  avatar_url text,
  color      text not null default '#86efac' check (color ~ '^#[0-9a-f]{6}$'), -- avatar colour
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

-- 8 random characters (40 bits) without look-alikes such as O/0 and I/1. Bytes 6-8 of a UUID are not fully random, so skip them.
create or replace function random_invite_code() returns text
language sql volatile set search_path = public as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', (get_byte(b, i) & 31) + 1, 1), '')
  from (select decode(replace(gen_random_uuid()::text, '-', ''), 'hex') as b offset 0) u, unnest(array[0, 1, 2, 3, 4, 5, 9, 10]) i;
$$;

-- One join code per team. In its own table because only owners and admins may see it.
create table team_invites (
  team_id uuid primary key references teams (id) on delete cascade,
  code    text not null unique default random_invite_code()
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

-- Group chat of a project: everyone in the project's team is in it.
create table project_messages (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects (id) on delete cascade,
  sender_id  uuid not null references profiles (id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

-- How far each person has read a project's chat: anything newer is unread.
create table project_reads (
  project_id uuid not null references projects (id) on delete cascade,
  user_id    uuid not null references profiles (id) on delete cascade,
  read_at    timestamptz not null,
  primary key (project_id, user_id)
);

-- Work submissions. Each send is a new version, so the full review history is kept.
create table submissions (
  id           uuid primary key default gen_random_uuid(),
  task_id      uuid not null references tasks (id) on delete cascade,
  submitter_id uuid not null references profiles (id) on delete cascade,
  version      int  not null check (version > 0),
  note         text not null check (char_length(note) between 5 and 1000),
  links        text[] not null default '{}' check (cardinality(links) <= 5),
  status       review_status not null default 'submitted',
  reviewer_id  uuid references profiles (id) on delete set null,
  reviewed_at  timestamptz,
  feedback     text not null default '' check (char_length(feedback) <= 1000),
  created_at   timestamptz not null default now(),
  unique (task_id, version),
  -- a revision request must say what to fix (who may review is checked in review_submission)
  check (status <> 'revision_requested' or char_length(feedback) >= 5)
);

-- File metadata; the bytes live in the private "submissions" Storage bucket at <team_id>/<submission_id>/<file name>.
create table submission_files (
  id            uuid primary key default gen_random_uuid(),
  submission_id uuid not null references submissions (id) on delete cascade,
  path          text not null unique,
  name          text not null,
  size          bigint not null check (size between 1 and 10485760), -- 10 MB
  mime          text not null
);

-- Keep completed_at in step with status, whoever updates the row.
create or replace function set_completed_at() returns trigger language plpgsql set search_path = public as $$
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
create index on project_messages (project_id, created_at);
create index on submissions (task_id, version desc);
create index on submissions (status) where status in ('submitted', 'in_review'); -- review queue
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

-- Every new account gets a profile; all other tables point to it.
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare n text := left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'username'), ''), split_part(new.email, '@', 1)), 30);
begin
  insert into profiles (id, username, email)
    values (new.id, case when char_length(n) >= 2 then n else 'user-' || left(new.id::text, 8) end, new.email);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- Invite by exact email. A function, so nobody needs read access to other people's emails.
create or replace function invite_member(p_team uuid, p_email text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not is_manager(p_team) then raise exception 'only owners and admins can invite'; end if;
  select id into uid from profiles where lower(email) = lower(trim(p_email));
  if uid is null then raise exception 'no account uses this email'; end if;
  insert into team_members (team_id, user_id, role) values (p_team, uid, 'member');
  insert into activity_logs (team_id, actor_id, action, target)
    select p_team, uid, 'joined_team', name from teams where id = p_team;
end $$;

-- The only way to create a team, so every team has its owner and a join code.
create or replace function create_team(p_name text, p_description text default '') returns uuid
language plpgsql security definer set search_path = public as $$
declare tid uuid;
begin
  insert into teams (name, description, owner_id) values (p_name, p_description, auth.uid()) returning id into tid;
  insert into team_members (team_id, user_id, role) values (tid, auth.uid(), 'owner');
  insert into team_invites (team_id) values (tid);
  insert into activity_logs (team_id, actor_id, action, target) values (tid, auth.uid(), 'created_team', p_name);
  return tid;
end $$;

-- Join with a code, always as a plain member.
create or replace function join_team(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare tid uuid;
begin
  select team_id into tid from team_invites where code = upper(regexp_replace(p_code, '[^A-Za-z0-9]', '', 'g'));
  if tid is null then raise exception 'invalid code'; end if;
  insert into team_members (team_id, user_id, role) values (tid, auth.uid(), 'member');
  insert into activity_logs (team_id, actor_id, action, target)
    select tid, auth.uid(), 'joined_team', name from teams where id = tid;
  return tid;
end $$;

-- Replace a leaked code; the old one stops working at once.
create or replace function reset_invite_code(p_team uuid) returns text
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not is_manager(p_team) then raise exception 'only owners and admins can invite'; end if;
  update team_invites set code = random_invite_code() where team_id = p_team returning code into c;
  return c;
end $$;

-- ---------- Review workflow ----------
-- Task status may only enter "review"/"done" (or leave "review") through these functions,
-- so "submitted" can never be mistaken for "done". The guard trigger enforces it for direct updates.
create or replace function guard_task_status() returns trigger language plpgsql set search_path = public as $$
begin
  if new.status is distinct from old.status
     and (new.status in ('review', 'done') or old.status = 'review')
     and coalesce(current_setting('devcrew.workflow', true), '') <> 'on' then
    raise exception 'use submit_work / review_submission to change this status';
  end if;
  if old.status = 'done' and new.status <> 'done' and not is_manager(team_of_project(new.project_id)) then
    raise exception 'only owners and admins can reopen finished work';
  end if;
  return new;
end $$;
create trigger tasks_status_guard before update of status on tasks
  for each row execute function guard_task_status();

create or replace function submit_work(p_task uuid, p_note text, p_links text[] default '{}') returns uuid
language plpgsql security definer set search_path = public as $$
declare t tasks; v int; sid uuid; team uuid;
begin
  select * into t from tasks where id = p_task for update;
  team := team_of_project(t.project_id);
  if not is_member(team) then raise exception 'not a member of this team'; end if;
  if t.status not in ('todo', 'doing') then raise exception 'task is not open for submission'; end if;
  if t.assignee_id is not null and t.assignee_id <> auth.uid() then raise exception 'only the assignee can submit'; end if;

  select coalesce(max(version), 0) + 1 into v from submissions where task_id = p_task;
  insert into submissions (task_id, submitter_id, version, note, links)
    values (p_task, auth.uid(), v, p_note, p_links) returning id into sid;

  perform set_config('devcrew.workflow', 'on', true);
  update tasks set status = 'review', assignee_id = coalesce(assignee_id, auth.uid()) where id = p_task;
  insert into activity_logs (team_id, actor_id, action, target, meta) values (team, auth.uid(), 'submitted_work', t.title, v::text);
  return sid;
end $$;

create or replace function start_review(p_submission uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update submissions s set status = 'in_review', reviewer_id = auth.uid()
  from tasks t
  where s.id = p_submission and t.id = s.task_id and s.status = 'submitted'
    and s.submitter_id <> auth.uid() and is_manager(team_of_project(t.project_id));
end $$;

create or replace function review_submission(p_submission uuid, p_approve boolean, p_feedback text default '') returns void
language plpgsql security definer set search_path = public as $$
declare s submissions; t tasks; team uuid;
begin
  select * into s from submissions where id = p_submission for update;
  select * into t from tasks where id = s.task_id;
  team := team_of_project(t.project_id);
  if not is_manager(team) then raise exception 'only owners and admins review work'; end if;
  -- Your own work: only when the team has no other owner/admin to review it.
  if s.submitter_id = auth.uid() and exists (
    select 1 from team_members where team_id = team and user_id <> auth.uid() and role in ('owner', 'admin')
  ) then raise exception 'you cannot review your own submission'; end if;
  if s.status not in ('submitted', 'in_review') then raise exception 'submission already reviewed'; end if;
  if s.id <> (select id from submissions where task_id = s.task_id order by version desc limit 1) then
    raise exception 'only the latest version can be reviewed';
  end if;

  update submissions
     set status = case when p_approve then 'approved' else 'revision_requested' end::review_status,
         reviewer_id = auth.uid(), reviewed_at = now(), feedback = coalesce(p_feedback, '')
   where id = s.id;

  perform set_config('devcrew.workflow', 'on', true);
  update tasks set status = case when p_approve then 'done' else 'doing' end::task_status where id = t.id;
  insert into activity_logs (team_id, actor_id, action, target, meta)
    values (team, auth.uid(), case when p_approve then 'approved_work' else 'requested_revision' end, t.title, s.version::text);
end $$;

-- The sender may pull a submission back before review starts.
create or replace function withdraw_submission(p_submission uuid) returns void
language plpgsql security definer set search_path = public as $$
declare tid uuid;
begin
  delete from submissions where id = p_submission and submitter_id = auth.uid() and status = 'submitted'
  returning task_id into tid;
  if tid is null then raise exception 'cannot withdraw this submission'; end if;
  perform set_config('devcrew.workflow', 'on', true);
  update tasks set status = 'doing' where id = tid;
end $$;

-- ---------- Row Level Security ----------
alter table profiles      enable row level security;
alter table teams         enable row level security;
alter table team_members  enable row level security;
alter table team_invites  enable row level security;
alter table projects      enable row level security;
alter table tasks         enable row level security;
alter table comments      enable row level security;
alter table activity_logs enable row level security;
alter table direct_messages enable row level security;
alter table project_messages enable row level security;
alter table project_reads enable row level security;
alter table submissions      enable row level security;
alter table submission_files enable row level security;

-- ---------- Privileges ----------
-- Grants say which actions the API may try at all; the policies below then pick the rows.
-- Signed-out visitors (anon) get nothing. Start from zero so project defaults don't matter.
revoke all on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;
grant update, delete on teams, team_members to authenticated; -- rows are added by create_team, join_team and invite_member
grant insert, update, delete on projects, tasks to authenticated;
grant insert on comments, activity_logs, direct_messages, submission_files to authenticated;
grant insert (project_id, sender_id, body) on project_messages to authenticated; -- not created_at: the server sets the time
grant insert, update on project_reads to authenticated;
grant update (username, avatar_url, color, title) on profiles to authenticated;
grant update (read_at) on direct_messages to authenticated;
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
revoke execute on function handle_new_user() from authenticated; -- only the sign-up trigger runs it

-- profiles: see yourself and your teammates; only edit yourself, and never the email (invites are matched on it)
create policy "profiles read"   on profiles for select to authenticated using (id = auth.uid() or shares_team(id));
create policy "profiles update" on profiles for update to authenticated using (id = auth.uid());

-- teams: members read; owner updates/deletes
create policy "teams read"   on teams for select to authenticated using (is_member(id) or owner_id = auth.uid());
create policy "teams update" on teams for update to authenticated using (owner_id = auth.uid());
create policy "teams delete" on teams for delete to authenticated using (owner_id = auth.uid());

-- team_members: members see the roster; people join through join_team() or invite_member(); the owner changes roles.
-- The owner row can't be handed out, changed or removed.
create policy "members read"   on team_members for select to authenticated using (is_member(team_id));
create policy "members update" on team_members for update to authenticated
  using (role <> 'owner' and exists (select 1 from teams where id = team_id and owner_id = auth.uid()));
create policy "members delete" on team_members for delete to authenticated
  using (role <> 'owner' and (is_manager(team_id) or user_id = auth.uid()));

-- team_invites: only owners and admins see the code
create policy "invites read" on team_invites for select to authenticated using (is_manager(team_id));

-- projects: members read; managers write
create policy "projects read"  on projects for select to authenticated using (is_member(team_id));
create policy "projects write" on projects for all    to authenticated using (is_manager(team_id)) with check (is_manager(team_id));

-- tasks: members read/create/update; managers delete
create policy "tasks read"   on tasks for select to authenticated using (is_member(team_of_project(project_id)));
create policy "tasks insert" on tasks for insert to authenticated
  with check (status in ('todo', 'doing') and is_member(team_of_project(project_id)));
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

-- project_messages: the project's team reads and writes, as yourself; project_reads: only your own
create policy "project chat read"   on project_messages for select to authenticated using (is_member(team_of_project(project_id)));
create policy "project chat insert" on project_messages for insert to authenticated with check (sender_id = auth.uid() and is_member(team_of_project(project_id)));
create policy "reads read"   on project_reads for select to authenticated using (user_id = auth.uid());
create policy "reads insert" on project_reads for insert to authenticated with check (user_id = auth.uid() and is_member(team_of_project(project_id)));
create policy "reads update" on project_reads for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and is_member(team_of_project(project_id)));

-- submissions: the whole team can read (so everyone sees progress); writes only through the functions above
create policy "submissions read" on submissions for select to authenticated using (is_member(team_of_task(task_id)));

-- submission_files: team reads; the sender attaches files to their own submission until it is decided
-- (files upload after submit_work, and a reviewer may open the task before the last one is done)
create policy "files read" on submission_files for select to authenticated
  using (exists (select 1 from submissions s where s.id = submission_id and is_member(team_of_task(s.task_id))));
create policy "files insert" on submission_files for insert to authenticated
  with check (exists (select 1 from submissions s where s.id = submission_id and s.submitter_id = auth.uid() and s.status in ('submitted', 'in_review')));

-- ---------- Realtime ----------
-- Supabase pushes new rows of these tables to open pages; the read policies above decide who gets each row.
alter publication supabase_realtime add table direct_messages, project_messages;

-- ---------- Storage: private bucket for submitted files ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('submissions', 'submissions', false, 10485760)
on conflict (id) do nothing;

-- Path is <team_id>/<submission_id>/<file>; only members of that team can read or upload.
create policy "submission files read" on storage.objects for select to authenticated
  using (bucket_id = 'submissions' and is_member(((storage.foldername(name))[1])::uuid));
create policy "submission files upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'submissions' and is_member(((storage.foldername(name))[1])::uuid));
-- Files can only be removed once their submission is gone (withdrawn, or its task or project was deleted).
create policy "submission files delete" on storage.objects for delete to authenticated
  using (bucket_id = 'submissions' and is_member(((storage.foldername(name))[1])::uuid)
    and not exists (select 1 from submissions s where s.id::text = (storage.foldername(name))[2]));
