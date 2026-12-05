# CollabLab — Database Architecture & Implementation Guide

**Stack:** Supabase PostgreSQL + Supabase Auth + Supabase Storage + Next.js (JavaScript)  
**Core Principle:** The database enforces all critical business invariants, access boundaries, and state transitions. The frontend must **never** be trusted to enforce permissions, role capacity, task completion rules, verified experience creation, or messaging privacy.

---

## 1. Database Architecture

### 1.1 Core Modules

| Module | Responsibility |
| :--- | :--- |
| **Users & Profiles** | Identity linkage (`auth.users`), public/private profiles, self-declared skills, and notification/messaging preferences |
| **Projects** | Project metadata, visibility (`public`/`private`), role definitions, active/historical memberships, join applications, and saved projects |
| **Task Management** | Kanban tasks, required skills, multi-member assignments, independent completion submissions, and immutable task activity logs |
| **Verified Experience** | Tamper-proof experience records and verified skill snapshots generated strictly from owner-approved task submissions |
| **Social & Communication** | User connections, user blocks, unified direct & project group conversations, messages, read tracking, and `@mentions` |
| **Notifications** | Actionable event notifications governed by user preferences and workflow rules (e.g., silent application rejections) |

### 1.2 Entity Relationship Overview

This conceptual map shows how the core entities relate across identity, projects, tasks, verified experience, and messaging.

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "has"
    PROFILES ||--|| USER_PREFERENCES : "configures"
    PROFILES ||--o{ PROFILE_SKILLS : "declares"
    SKILLS ||--o{ PROFILE_SKILLS : "describes"

    PROFILES ||--o{ PROJECTS : "creates"
    PROJECTS ||--o{ PROJECT_ROLES : "defines"
    PROJECTS ||--o{ PROJECT_MEMBERS : "has"
    PROJECT_ROLES ||--o{ PROJECT_MEMBERS : "assigns"
    PROFILES ||--o{ PROJECT_MEMBERS : "joins_as"

    PROJECTS ||--o{ JOIN_REQUESTS : "receives"
    PROJECT_ROLES ||--o{ JOIN_REQUESTS : "targets"
    PROFILES ||--o{ JOIN_REQUESTS : "submits"
    PROFILES ||--o{ SAVED_PROJECTS : "bookmarks"
    PROJECTS ||--o{ SAVED_PROJECTS : "saved_by"

    PROJECTS ||--o{ TASKS : "contains"
    TASKS ||--o{ TASK_REQUIRED_SKILLS : "requires"
    SKILLS ||--o{ TASK_REQUIRED_SKILLS : "tagged_on"
    TASKS ||--o{ TASK_ASSIGNEES : "assigned"
    PROFILES ||--o{ TASK_ASSIGNEES : "works_on"
    TASKS ||--o{ TASK_COMPLETION_SUBMISSIONS : "receives"
    PROFILES ||--o{ TASK_COMPLETION_SUBMISSIONS : "submits"
    TASKS ||--o{ TASK_ACTIVITY : "records"

    PROFILES ||--o{ MEMBER_EXPERIENCES : "earns"
    PROJECTS ||--o{ MEMBER_EXPERIENCES : "context_for"
    TASKS ||--o{ MEMBER_EXPERIENCES : "verifies"
    MEMBER_EXPERIENCES ||--o{ EXPERIENCE_SKILLS : "records"
    SKILLS ||--o{ EXPERIENCE_SKILLS : "evidenced_by"

    PROFILES ||--o{ CONNECTIONS : "connects"
    PROFILES ||--o{ USER_BLOCKS : "blocks"

    PROJECTS ||--o| CONVERSATIONS : "hosts"
    CONVERSATIONS ||--o{ CONVERSATION_MEMBERS : "includes"
    PROFILES ||--o{ CONVERSATION_MEMBERS : "participates_in"
    CONVERSATIONS ||--o{ MESSAGES : "contains"
    PROFILES ||--o{ MESSAGES : "sends"
    MESSAGES ||--o{ MESSAGE_MENTIONS : "tags"
    PROFILES ||--o{ MESSAGE_MENTIONS : "mentioned_in"

    PROFILES ||--o{ NOTIFICATIONS : "receives"
```

---

## 2. Table Inventory & Key Design Decisions

| Module | Tables |
| :--- | :--- |
| **User Profiles** | `profiles`, `skills`, `profile_skills`, `user_preferences` |
| **Projects** | `projects`, `project_roles`, `project_members`, `join_requests`, `saved_projects` |
| **Tasks** | `tasks`, `task_required_skills`, `task_assignees`, `task_completion_submissions`, `task_activity` |
| **Verified Experience** | `member_experiences`, `experience_skills` |
| **Social** | `connections`, `user_blocks` |
| **Messaging** | `conversations`, `conversation_members`, `messages`, `message_mentions` |
| **Notifications** | `notifications` |

### Important Architectural Choices

1. **Single membership row per `(project_id, user_id)`:** `project_members` stores one current membership record per user and project (`unique (project_id, user_id)`). Leaving or being removed updates `status` (`'left'` or `'removed'`), so rejoining updates the row back to `'active'` without creating duplicate membership records.
2. **Two-tier membership only (`owner` / `member`):** Owners also have a row in `project_members` with `membership_type = 'owner'` and `project_role_id is null`, enforced by a `CHECK` constraint. Regular members use `membership_type = 'member'` and require a valid `project_role_id` belonging to the same project (enforced via composite foreign key `(project_role_id, project_id)`). There is no `admin` or `manager` role.
3. **Derived role capacity:** Role availability is never stored as a mutable counter. It is computed dynamically as `openings - count(active members)` via the `project_role_availability` view and locked transactionally during application/approval RPCs.
4. **Independent multi-assignee task completion:** A task can have multiple `task_assignees`, and each assignee submits their own row in `task_completion_submissions`. A task transitions to `'done'` **only** when every current assignee has an `'approved'` submission.
5. **Verified experience is strictly owner-verified:** Rows in `member_experiences` and `experience_skills` are created exclusively inside the owner-approval RPC—never on task assignment or self-submission—keeping self-declared `profile_skills` cleanly separated from verified work history.
6. **Public vs. private boundary:** Public project metadata and active team rosters are readable on public project pages, while tasks, submissions, activity logs, CVs, and project chats are strictly isolated to authorized workspace participants.

---

## 3. Migration 001 — Core Schema, Tables & Constraints

Run in **Supabase Dashboard → SQL Editor** or store as `supabase/migrations/001_core_schema.sql`. Assumes Supabase's built-in `auth.users` table.

```sql
-- =========================================================
-- COLLABLAB | MIGRATION 001
-- Core schema, tables, relationships and constraints
-- =========================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------
-- 1. PROFILES AND SKILLS
-- ---------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  full_name text not null,
  avatar_url text,
  headline text,
  bio text,
  location text,
  github_url text,
  portfolio_url text,
  website_url text,
  visibility text not null default 'public'
    check (visibility in ('public', 'private')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.skills (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table public.profile_skills (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete cascade,
  proficiency text not null default 'beginner'
    check (proficiency in ('beginner', 'intermediate', 'advanced', 'expert')),
  created_at timestamptz not null default now(),
  primary key (profile_id, skill_id)
);

create table public.user_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  message_privacy text not null default 'everyone'
    check (message_privacy in ('everyone', 'connections', 'nobody')),
  email_notifications boolean not null default true,
  project_notifications boolean not null default true,
  message_notifications boolean not null default true,
  connection_notifications boolean not null default true,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------
-- 2. PROJECTS, ROLES AND MEMBERS
-- ---------------------------------------------------------

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id),
  title text not null,
  slug text not null unique,
  short_description text,
  description text not null,
  cover_image_url text,
  category text,
  visibility text not null default 'public'
    check (visibility in ('public', 'private')),
  status text not null default 'active'
    check (status in ('active', 'completed', 'archived')),
  repository_url text,
  demo_url text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.project_roles (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  description text,
  openings integer not null default 1 check (openings >= 1),
  is_open boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, project_id)
);

create table public.project_members (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  project_role_id uuid,
  membership_type text not null default 'member'
    check (membership_type in ('owner', 'member')),
  status text not null default 'active'
    check (status in ('active', 'left', 'removed')),
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, user_id),
  foreign key (project_role_id, project_id)
    references public.project_roles(id, project_id),
  check (
    (membership_type = 'owner' and project_role_id is null)
    or
    (membership_type = 'member' and project_role_id is not null)
  )
);

-- ---------------------------------------------------------
-- 3. PROJECT JOIN REQUESTS
-- ---------------------------------------------------------

create table public.join_requests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  applicant_id uuid not null references public.profiles(id) on delete cascade,
  project_role_id uuid not null,
  cover_letter text not null,
  resume_path text,
  portfolio_url text,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'withdrawn')),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (project_role_id, project_id)
    references public.project_roles(id, project_id)
);

create unique index one_pending_application_per_project
on public.join_requests(project_id, applicant_id)
where status = 'pending';

-- ---------------------------------------------------------
-- 4. SAVED PROJECTS
-- ---------------------------------------------------------

create table public.saved_projects (
  user_id uuid not null references public.profiles(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, project_id)
);

-- ---------------------------------------------------------
-- 5. TASKS
-- ---------------------------------------------------------

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  created_by uuid not null references public.profiles(id),
  title text not null,
  description text,
  status text not null default 'todo'
    check (status in ('todo', 'in_progress', 'review', 'done')),
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high', 'urgent')),
  deadline timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.task_required_skills (
  task_id uuid not null references public.tasks(id) on delete cascade,
  skill_id uuid not null references public.skills(id),
  primary key (task_id, skill_id)
);

create table public.task_assignees (
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  assigned_at timestamptz not null default now(),
  primary key (task_id, user_id)
);

create table public.task_completion_submissions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  submission_note text,
  status text not null default 'submitted'
    check (status in ('submitted', 'approved', 'rejected')),
  submitted_at timestamptz not null default now(),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  feedback text,
  unique (task_id, user_id)
);

create table public.task_activity (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  event_type text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------
-- 6. VERIFIED EXPERIENCE
-- ---------------------------------------------------------

create table public.member_experiences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  project_id uuid not null references public.projects(id),
  task_id uuid not null references public.tasks(id),
  task_title_snapshot text not null,
  task_description_snapshot text,
  completed_at timestamptz not null,
  verified_by uuid not null references public.profiles(id),
  verified_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (task_id, user_id)
);

create table public.experience_skills (
  experience_id uuid not null references public.member_experiences(id) on delete cascade,
  skill_id uuid not null references public.skills(id),
  primary key (experience_id, skill_id)
);

-- ---------------------------------------------------------
-- 7. CONNECTIONS AND BLOCKS
-- ---------------------------------------------------------

create table public.connections (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (requester_id <> addressee_id),
  unique (requester_id, addressee_id)
);

create table public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

-- ---------------------------------------------------------
-- 8. CONVERSATIONS AND MESSAGES
-- ---------------------------------------------------------

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('direct', 'project')),
  project_id uuid references public.projects(id) on delete cascade,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  check (
    (type = 'direct' and project_id is null)
    or
    (type = 'project' and project_id is not null)
  )
);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz,
  left_at timestamptz,
  primary key (conversation_id, user_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id),
  content text not null,
  reply_to_id uuid references public.messages(id) on delete set null,
  edited_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.message_mentions (
  message_id uuid not null references public.messages(id) on delete cascade,
  mentioned_user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (message_id, mentioned_user_id)
);

-- ---------------------------------------------------------
-- 9. NOTIFICATIONS
-- ---------------------------------------------------------

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  type text not null,
  title text not null,
  body text,
  entity_type text,
  entity_id uuid,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- =========================================================
-- END MIGRATION 001
-- =========================================================
```

---

## 4. Migration 002 — Indexes, Helper Functions, Triggers & Availability View

Store as `supabase/migrations/002_indexes_helpers.sql`.

- **Indexes:** Cover discovery filtering, owner application queues, Kanban board queries, deadlines, task activity timelines, verified experience feeds, message history, and unread notifications.
- **`SECURITY DEFINER` helpers:** `is_project_member`, `is_project_owner`, and `is_conversation_member` prevent infinite recursion when RLS policies query membership tables.
- **`project_role_availability` view (`security_invoker = true`):** Computes `filled` and `available` openings dynamically from active `project_members` without maintaining a separate counter.

```sql
-- =========================================================
-- COLLABLAB | MIGRATION 002
-- Indexes, helper functions and timestamps
-- =========================================================

-- Common lookup indexes
create index projects_owner_idx
  on public.projects(owner_id);

create index projects_visibility_status_idx
  on public.projects(visibility, status);

create index project_roles_project_idx
  on public.project_roles(project_id);

create index project_members_user_idx
  on public.project_members(user_id);

create index project_members_active_project_idx
  on public.project_members(project_id, project_role_id)
  where status = 'active';

create index join_requests_owner_queue_idx
  on public.join_requests(project_id, status, created_at desc);

create index tasks_project_status_idx
  on public.tasks(project_id, status);

create index tasks_deadline_idx
  on public.tasks(project_id, deadline);

create index task_assignees_user_idx
  on public.task_assignees(user_id);

create index task_activity_task_date_idx
  on public.task_activity(task_id, created_at desc);

create index experiences_user_idx
  on public.member_experiences(user_id, verified_at desc);

create index messages_conversation_date_idx
  on public.messages(conversation_id, created_at desc);

create index notifications_user_unread_idx
  on public.notifications(user_id, created_at desc)
  where is_read = false;

create index connections_addressee_status_idx
  on public.connections(addressee_id, status);

-- ---------------------------------------------------------
-- Helper: update updated_at automatically
-- ---------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles',
    'user_preferences',
    'projects',
    'project_roles',
    'project_members',
    'join_requests',
    'tasks',
    'connections'
  ]
  loop
    execute format(
      'create trigger set_updated_at
       before update on public.%I
       for each row execute function public.set_updated_at()',
      table_name
    );
  end loop;
end;
$$;

-- ---------------------------------------------------------
-- Helper: membership and ownership checks
-- SECURITY DEFINER avoids recursive RLS evaluation.
-- ---------------------------------------------------------

create or replace function public.is_project_member(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.project_members pm
    where pm.project_id = p_project_id
      and pm.user_id = (select auth.uid())
      and pm.status = 'active'
  );
$$;

create or replace function public.is_project_owner(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.projects p
    where p.id = p_project_id
      and p.owner_id = (select auth.uid())
  );
$$;

create or replace function public.is_conversation_member(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.conversation_members cm
    where cm.conversation_id = p_conversation_id
      and cm.user_id = (select auth.uid())
      and cm.left_at is null
  );
$$;

-- Prevent clients from calling helper functions for arbitrary users.
revoke all on function public.is_project_member(uuid) from public;
revoke all on function public.is_project_owner(uuid) from public;
revoke all on function public.is_conversation_member(uuid) from public;

grant execute on function public.is_project_member(uuid) to authenticated;
grant execute on function public.is_project_owner(uuid) to authenticated;
grant execute on function public.is_conversation_member(uuid) to authenticated;

-- ---------------------------------------------------------
-- Role availability view
-- ---------------------------------------------------------

create or replace view public.project_role_availability
with (security_invoker = true)
as
select
  r.id,
  r.project_id,
  r.title,
  r.description,
  r.openings,
  r.is_open,
  count(pm.id)::integer as filled,
  greatest(r.openings - count(pm.id)::integer, 0) as available
from public.project_roles r
left join public.project_members pm
  on pm.project_role_id = r.id
  and pm.project_id = r.project_id
  and pm.status = 'active'
group by r.id;
```

---

## 5. Migration 003 — Role Capacity & Recruitment Transactions

Store as `supabase/migrations/003_project_recruitment.sql`.

These workflows must execute inside atomic PL/pgSQL transactions rather than separate client calls:

| RPC Function | Responsibility | Key Safeguards |
| :--- | :--- | :--- |
| `submit_join_request` | Submits an application for an open role | Blocks self-application, duplicate pending applications, closed/full roles; locks role row (`FOR UPDATE`); notifies project owner |
| `approve_join_request` | Approves pending request & creates/reactivates membership | Owner-only check; locks request & role rows (`FOR UPDATE`); prevents oversubscribing capacity; notifies applicant |
| `reject_join_request` | Marks pending request as `'rejected'` | Owner-only check; **does not notify applicant** (per PRD); user remains eligible to reapply |
| `update_project_role` | Updates `openings` and `is_open` | Owner-only check; forbids reducing `openings` below active filled count or `< 1` |

> **Critical rule:** Never permit ordinary clients to insert or reactivate `project_members` directly. Every path that activates a member must enforce role capacity transactionally.

```sql
-- =========================================================
-- COLLABLAB | MIGRATION 003
-- Recruitment transaction functions
-- =========================================================

-- Submit an application
create or replace function public.submit_join_request(
  p_project_id uuid,
  p_role_id uuid,
  p_cover_letter text,
  p_resume_path text default null,
  p_portfolio_url text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_request_id uuid;
  v_owner_id uuid;
  v_available integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if length(trim(coalesce(p_cover_letter, ''))) = 0 then
    raise exception 'Cover letter is required';
  end if;

  select p.owner_id
  into v_owner_id
  from public.projects p
  where p.id = p_project_id
    and p.visibility = 'public'
    and p.status = 'active';

  if v_owner_id is null then
    raise exception 'Project not found or not accepting applications';
  end if;

  if v_owner_id = v_user_id then
    raise exception 'Project owner cannot apply to their own project';
  end if;

  if exists (
    select 1 from public.project_members pm
    where pm.project_id = p_project_id
      and pm.user_id = v_user_id
      and pm.status = 'active'
  ) then
    raise exception 'You are already a project member';
  end if;

  -- Lock role so concurrent applications/approvals
  -- cannot oversubscribe its available capacity.
  perform 1
  from public.project_roles r
  where r.id = p_role_id
    and r.project_id = p_project_id
    and r.is_open = true
  for update;

  if not found then
    raise exception 'This role is not accepting applications';
  end if;

  select r.openings - count(pm.id)::integer
  into v_available
  from public.project_roles r
  left join public.project_members pm
    on pm.project_role_id = r.id
    and pm.status = 'active'
  where r.id = p_role_id
  group by r.openings;

  if coalesce(v_available, 0) <= 0 then
    raise exception 'This role is already filled';
  end if;

  if exists (
    select 1
    from public.join_requests jr
    where jr.project_id = p_project_id
      and jr.applicant_id = v_user_id
      and jr.status = 'pending'
  ) then
    raise exception 'You already have a pending application';
  end if;

  insert into public.join_requests (
    project_id,
    applicant_id,
    project_role_id,
    cover_letter,
    resume_path,
    portfolio_url
  )
  values (
    p_project_id,
    v_user_id,
    p_role_id,
    trim(p_cover_letter),
    p_resume_path,
    p_portfolio_url
  )
  returning id into v_request_id;

  insert into public.notifications (
    user_id,
    actor_id,
    type,
    title,
    body,
    entity_type,
    entity_id
  )
  values (
    v_owner_id,
    v_user_id,
    'project_join_request',
    'New project application',
    'Someone has applied to join your project.',
    'join_request',
    v_request_id
  );

  return v_request_id;
end;
$$;

-- Approve a join request
create or replace function public.approve_join_request(
  p_request_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.join_requests%rowtype;
  v_owner_id uuid;
  v_openings integer;
  v_filled integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select *
  into v_request
  from public.join_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Application not found';
  end if;

  select owner_id
  into v_owner_id
  from public.projects
  where id = v_request.project_id;

  if v_owner_id is distinct from auth.uid() then
    raise exception 'Only the project owner can approve applications';
  end if;

  if v_request.status <> 'pending' then
    raise exception 'Application is no longer pending';
  end if;

  -- Serialize approvals for this role.
  select openings
  into v_openings
  from public.project_roles
  where id = v_request.project_role_id
    and project_id = v_request.project_id
    and is_open = true
  for update;

  if not found then
    raise exception 'Role is closed or no longer available';
  end if;

  select count(*)::integer
  into v_filled
  from public.project_members
  where project_id = v_request.project_id
    and project_role_id = v_request.project_role_id
    and status = 'active';

  if v_filled >= v_openings then
    raise exception 'No openings remain for this role';
  end if;

  if exists (
    select 1
    from public.project_members
    where project_id = v_request.project_id
      and user_id = v_request.applicant_id
      and status = 'active'
  ) then
    raise exception 'Applicant is already a project member';
  end if;

  insert into public.project_members (
    project_id,
    user_id,
    project_role_id,
    membership_type,
    status
  )
  values (
    v_request.project_id,
    v_request.applicant_id,
    v_request.project_role_id,
    'member',
    'active'
  )
  on conflict (project_id, user_id)
  do update set
    project_role_id = excluded.project_role_id,
    membership_type = 'member',
    status = 'active',
    joined_at = now(),
    updated_at = now();

  update public.join_requests
  set status = 'approved',
      reviewed_by = auth.uid(),
      reviewed_at = now()
  where id = p_request_id;

  insert into public.notifications (
    user_id,
    actor_id,
    type,
    title,
    body,
    entity_type,
    entity_id
  )
  values (
    v_request.applicant_id,
    auth.uid(),
    'project_join_approved',
    'Your application was approved',
    'You are now a member of the project.',
    'project',
    v_request.project_id
  );
end;
$$;

-- Reject a join request.
-- As decided, this does NOT notify the applicant.
create or replace function public.reject_join_request(
  p_request_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.join_requests%rowtype;
begin
  select *
  into v_request
  from public.join_requests
  where id = p_request_id
  for update;

  if not found or v_request.status <> 'pending' then
    raise exception 'Pending application not found';
  end if;

  if not exists (
    select 1
    from public.projects p
    where p.id = v_request.project_id
      and p.owner_id = auth.uid()
  ) then
    raise exception 'Only the project owner can reject applications';
  end if;

  update public.join_requests
  set status = 'rejected',
      reviewed_by = auth.uid(),
      reviewed_at = now()
  where id = p_request_id;
end;
$$;

-- Owner edits role openings or recruitment status.
create or replace function public.update_project_role(
  p_role_id uuid,
  p_openings integer,
  p_is_open boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project_id uuid;
  v_filled integer;
begin
  if p_openings < 1 then
    raise exception 'Openings must be at least 1';
  end if;

  select project_id
  into v_project_id
  from public.project_roles
  where id = p_role_id
  for update;

  if not found then
    raise exception 'Role not found';
  end if;

  if not public.is_project_owner(v_project_id) then
    raise exception 'Only the project owner can edit roles';
  end if;

  select count(*)::integer
  into v_filled
  from public.project_members
  where project_id = v_project_id
    and project_role_id = p_role_id
    and status = 'active';

  if p_openings < v_filled then
    raise exception 'Openings cannot be lower than active members';
  end if;

  update public.project_roles
  set openings = p_openings,
      is_open = p_is_open,
      updated_at = now()
  where id = p_role_id;
end;
$$;

-- Restrict direct public execution of privileged functions.
revoke all on function public.submit_join_request(uuid, uuid, text, text, text) from public;
revoke all on function public.approve_join_request(uuid) from public;
revoke all on function public.reject_join_request(uuid) from public;
revoke all on function public.update_project_role(uuid, integer, boolean) from public;

grant execute on function public.submit_join_request(uuid, uuid, text, text, text) to authenticated;
grant execute on function public.approve_join_request(uuid) to authenticated;
grant execute on function public.reject_join_request(uuid) to authenticated;
grant execute on function public.update_project_role(uuid, integer, boolean) to authenticated;
```

---

## 6. Migration 004 — Task Completion & Verified Experience

Store as `supabase/migrations/004_task_completion.sql`.

### Enforced Rules
1. Only an assigned member (`task_assignees`) can submit completion for themselves.
2. Only the project owner can approve or reject a submission.
3. A `'rejected'` submission can be updated and resubmitted; an `'approved'` submission is locked.
4. Approving a submission writes an immutable snapshot into `member_experiences` and copies `task_required_skills` into `experience_skills`.
5. A task transitions to `'done'` **only** when it has at least one assignee **and** every current assignee's submission is `'approved'`.
6. A task with zero assignees cannot become `'done'` through this workflow.

```sql
-- =========================================================
-- COLLABLAB | MIGRATION 004
-- Task completion and experience verification
-- =========================================================

-- Member submits or resubmits their work.
create or replace function public.submit_task_completion(
  p_task_id uuid,
  p_submission_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_submission_id uuid;
  v_project_id uuid;
  v_existing_status text;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select project_id
  into v_project_id
  from public.tasks
  where id = p_task_id;

  if v_project_id is null then
    raise exception 'Task not found';
  end if;

  if not exists (
    select 1
    from public.task_assignees
    where task_id = p_task_id
      and user_id = v_user_id
  ) then
    raise exception 'Only assigned members can submit completion';
  end if;

  select status
  into v_existing_status
  from public.task_completion_submissions
  where task_id = p_task_id
    and user_id = v_user_id
  for update;

  if v_existing_status = 'approved' then
    raise exception 'This completion has already been approved';
  end if;

  insert into public.task_completion_submissions (
    task_id,
    user_id,
    submission_note,
    status,
    submitted_at,
    reviewed_by,
    reviewed_at,
    feedback
  )
  values (
    p_task_id,
    v_user_id,
    p_submission_note,
    'submitted',
    now(),
    null,
    null,
    null
  )
  on conflict (task_id, user_id)
  do update set
    submission_note = excluded.submission_note,
    status = 'submitted',
    submitted_at = now(),
    reviewed_by = null,
    reviewed_at = null,
    feedback = null
  returning id into v_submission_id;

  update public.tasks
  set status = 'review',
      updated_at = now()
  where id = p_task_id
    and status <> 'done';

  insert into public.task_activity (
    task_id, actor_id, event_type, details
  )
  values (
    p_task_id,
    v_user_id,
    'completion_submitted',
    jsonb_build_object('submission_id', v_submission_id)
  );

  -- Notify project owner.
  insert into public.notifications (
    user_id, actor_id, type, title, body, entity_type, entity_id
  )
  select
    p.owner_id,
    v_user_id,
    'task_completion_submitted',
    'Task completion submitted',
    'A project member submitted task completion for review.',
    'task',
    p_task_id
  from public.projects p
  where p.id = v_project_id;

  return v_submission_id;
end;
$$;

-- Owner approves or rejects one member's submission.
create or replace function public.review_task_completion(
  p_submission_id uuid,
  p_approve boolean,
  p_feedback text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_submission public.task_completion_submissions%rowtype;
  v_project_id uuid;
  v_task_title text;
  v_task_description text;
  v_deadline timestamptz;
  v_all_approved boolean;
  v_experience_id uuid;
begin
  select s.*
  into v_submission
  from public.task_completion_submissions s
  where s.id = p_submission_id
  for update;

  if not found or v_submission.status <> 'submitted' then
    raise exception 'Submission not found or already reviewed';
  end if;

  select t.project_id, t.title, t.description, t.deadline
  into v_project_id, v_task_title, v_task_description, v_deadline
  from public.tasks t
  where t.id = v_submission.task_id
  for update;

  if not public.is_project_owner(v_project_id) then
    raise exception 'Only the project owner can review completion';
  end if;

  update public.task_completion_submissions
  set status = case when p_approve then 'approved' else 'rejected' end,
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      feedback = p_feedback
  where id = p_submission_id;

  insert into public.task_activity (
    task_id, actor_id, event_type, details
  )
  values (
    v_submission.task_id,
    auth.uid(),
    case when p_approve
      then 'completion_approved'
      else 'completion_rejected'
    end,
    jsonb_build_object(
      'user_id', v_submission.user_id,
      'submission_id', p_submission_id
    )
  );

  if p_approve then
    insert into public.member_experiences (
      user_id,
      project_id,
      task_id,
      task_title_snapshot,
      task_description_snapshot,
      completed_at,
      verified_by
    )
    values (
      v_submission.user_id,
      v_project_id,
      v_submission.task_id,
      v_task_title,
      v_task_description,
      v_submission.submitted_at,
      auth.uid()
    )
    on conflict (task_id, user_id) do nothing
    returning id into v_experience_id;

    -- Copy the task's required skills into verified experience.
    if v_experience_id is not null then
      insert into public.experience_skills (experience_id, skill_id)
      select v_experience_id, trs.skill_id
      from public.task_required_skills trs
      where trs.task_id = v_submission.task_id
      on conflict do nothing;
    end if;

    insert into public.notifications (
      user_id, actor_id, type, title, body, entity_type, entity_id
    )
    values (
      v_submission.user_id,
      auth.uid(),
      'task_completion_approved',
      'Task completion approved',
      'Your contribution has been verified.',
      'task',
      v_submission.task_id
    );
  else
    insert into public.notifications (
      user_id, actor_id, type, title, body, entity_type, entity_id
    )
    values (
      v_submission.user_id,
      auth.uid(),
      'task_completion_rejected',
      'Task completion needs changes',
      coalesce(p_feedback, 'Please review the owner feedback and resubmit.'),
      'task',
      v_submission.task_id
    );
  end if;

  -- A task is done only if every current assignee is approved.
  select
    exists (
      select 1
      from public.task_assignees ta
      where ta.task_id = v_submission.task_id
    )
    and not exists (
      select 1
      from public.task_assignees ta
      left join public.task_completion_submissions s
        on s.task_id = ta.task_id
        and s.user_id = ta.user_id
      where ta.task_id = v_submission.task_id
        and coalesce(s.status, '') <> 'approved'
    )
  into v_all_approved;

  if v_all_approved then
    update public.tasks
    set status = 'done',
        updated_at = now()
    where id = v_submission.task_id;
  else
    update public.tasks
    set status = case
      when exists (
        select 1
        from public.task_completion_submissions s
        join public.task_assignees ta
          on ta.task_id = s.task_id
          and ta.user_id = s.user_id
        where s.task_id = v_submission.task_id
          and s.status = 'submitted'
      ) then 'review'
      else 'in_progress'
    end,
    updated_at = now()
    where id = v_submission.task_id
      and status <> 'done';
  end if;
end;
$$;

revoke all on function public.submit_task_completion(uuid, text) from public;
revoke all on function public.review_task_completion(uuid, boolean, text) from public;

grant execute on function public.submit_task_completion(uuid, text) to authenticated;
grant execute on function public.review_task_completion(uuid, boolean, text) to authenticated;
```

> **Important Production Notes:**
> - **Protect approved assignees:** Do not allow removing an assignee from `task_assignees` once their submission is `'approved'`, or the task's completion state could diverge from `member_experiences`. Route assignee edits through a controlled RPC that enforces this and writes to `task_activity`.
> - **`completed_at` vs. `verified_at`:** `completed_at` records `v_submission.submitted_at` (ideal for on-time reliability vs. `tasks.deadline`), while `verified_at` records when the owner approved it.

---

## 7. Migration 005 — Project Ownership Trigger & Row Level Security (RLS)

Store as `supabase/migrations/005_rls_policies.sql`.

### 7.1 Automatic Owner Membership Trigger

```sql
-- Create owner membership whenever a project is created.
create or replace function public.add_project_owner_membership()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.project_members (
    project_id,
    user_id,
    membership_type,
    project_role_id,
    status
  )
  values (
    new.id,
    new.owner_id,
    'owner',
    null,
    'active'
  );

  return new;
end;
$$;

create trigger after_project_created
after insert on public.projects
for each row
execute function public.add_project_owner_membership();
```

### 7.2 Enable RLS on All Tables

```sql
-- Enable RLS on all application tables.
alter table public.profiles enable row level security;
alter table public.skills enable row level security;
alter table public.profile_skills enable row level security;
alter table public.user_preferences enable row level security;
alter table public.projects enable row level security;
alter table public.project_roles enable row level security;
alter table public.project_members enable row level security;
alter table public.join_requests enable row level security;
alter table public.saved_projects enable row level security;
alter table public.tasks enable row level security;
alter table public.task_required_skills enable row level security;
alter table public.task_assignees enable row level security;
alter table public.task_completion_submissions enable row level security;
alter table public.task_activity enable row level security;
alter table public.member_experiences enable row level security;
alter table public.experience_skills enable row level security;
alter table public.connections enable row level security;
alter table public.user_blocks enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.message_mentions enable row level security;
alter table public.notifications enable row level security;
```

### 7.3 Baseline RLS Policies

```sql
-- =========================================================
-- PROFILES
-- =========================================================

create policy "Read public profiles or own profile"
on public.profiles for select
using (
  visibility = 'public'
  or id = (select auth.uid())
);

create policy "Update own profile"
on public.profiles for update
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create policy "Read own profile skills or public profile skills"
on public.profile_skills for select
using (
  exists (
    select 1 from public.profiles p
    where p.id = profile_id
      and (p.visibility = 'public' or p.id = (select auth.uid()))
  )
);

create policy "Manage own profile skills"
on public.profile_skills for all
using (profile_id = (select auth.uid()))
with check (profile_id = (select auth.uid()));

create policy "Read skills catalog"
on public.skills for select
using (true);

-- Only authenticated users should manage preferences.
create policy "Read own preferences"
on public.user_preferences for select
using (user_id = (select auth.uid()));

create policy "Insert own preferences"
on public.user_preferences for insert
with check (user_id = (select auth.uid()));

create policy "Update own preferences"
on public.user_preferences for update
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

-- =========================================================
-- PROJECTS
-- Public project details are visible to everyone.
-- Private projects are visible only to active members.
-- =========================================================

create policy "Read public projects or own workspace projects"
on public.projects for select
using (
  visibility = 'public'
  or owner_id = (select auth.uid())
  or public.is_project_member(id)
);

create policy "Authenticated users create projects"
on public.projects for insert
to authenticated
with check (owner_id = (select auth.uid()));

create policy "Owner updates project"
on public.projects for update
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy "Owner deletes project"
on public.projects for delete
using (owner_id = (select auth.uid()));

-- Public role information is visible with public projects.
create policy "Read roles for visible projects"
on public.project_roles for select
using (
  exists (
    select 1 from public.projects p
    where p.id = project_id
      and (
        p.visibility = 'public'
        or public.is_project_member(p.id)
      )
  )
);

-- Project role writes should go through owner-controlled RPC.
-- Do not create direct client insert/update/delete policies.

-- Team membership records: public active team information,
-- and full membership access within the authorized workspace.
create policy "Read visible project memberships"
on public.project_members for select
using (
  public.is_project_member(project_id)
  or (
    status = 'active'
    and exists (
      select 1 from public.projects p
      where p.id = project_id
        and p.visibility = 'public'
    )
  )
);

-- No direct membership writes from clients.
-- Use approval / invitation / leave RPCs.

-- =========================================================
-- JOIN REQUESTS
-- Applicant and project owner can view the application.
-- =========================================================

create policy "Applicant or owner reads join request"
on public.join_requests for select
using (
  applicant_id = (select auth.uid())
  or public.is_project_owner(project_id)
);

create policy "Applicant withdraws own pending request"
on public.join_requests for update
using (
  applicant_id = (select auth.uid())
  and status = 'pending'
)
with check (
  applicant_id = (select auth.uid())
  and status = 'withdrawn'
);

-- No direct insert, approval or rejection policies.
-- Application and review go through RPCs.

-- =========================================================
-- SAVED PROJECTS
-- =========================================================

create policy "Manage own saved projects"
on public.saved_projects for all
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

-- =========================================================
-- TASKS AND WORKSPACE
-- Only active project members can read task information.
-- =========================================================

create policy "Project members read tasks"
on public.tasks for select
using (public.is_project_member(project_id));

create policy "Project members create tasks"
on public.tasks for insert
to authenticated
with check (
  created_by = (select auth.uid())
  and public.is_project_member(project_id)
);

create policy "Project members update tasks"
on public.tasks for update
using (public.is_project_member(project_id))
with check (public.is_project_member(project_id));

create policy "Project owner deletes tasks"
on public.tasks for delete
using (public.is_project_owner(project_id));

create policy "Members read task required skills"
on public.task_required_skills for select
using (
  exists (
    select 1 from public.tasks t
    where t.id = task_id
      and public.is_project_member(t.project_id)
  )
);

create policy "Members read task assignees"
on public.task_assignees for select
using (
  exists (
    select 1 from public.tasks t
    where t.id = task_id
      and public.is_project_member(t.project_id)
  )
);

create policy "Members read task submissions"
on public.task_completion_submissions for select
using (
  exists (
    select 1
    from public.tasks t
    where t.id = task_id
      and (
        public.is_project_owner(t.project_id)
        or user_id = (select auth.uid())
      )
  )
);

create policy "Members read task activity"
on public.task_activity for select
using (
  exists (
    select 1 from public.tasks t
    where t.id = task_id
      and public.is_project_member(t.project_id)
  )
);

-- No direct client writes to task activity, submissions,
-- or verified experience. Use controlled RPCs.

-- =========================================================
-- VERIFIED EXPERIENCE
-- =========================================================

create policy "Read visible member experiences"
on public.member_experiences for select
using (
  user_id = (select auth.uid())
  or exists (
    select 1 from public.profiles p
    where p.id = user_id
      and p.visibility = 'public'
  )
);

create policy "Read experience skills"
on public.experience_skills for select
using (
  exists (
    select 1
    from public.member_experiences e
    join public.profiles p on p.id = e.user_id
    where e.id = experience_id
      and (
        e.user_id = (select auth.uid())
        or p.visibility = 'public'
      )
  )
);

-- =========================================================
-- CONNECTIONS AND BLOCKS
-- =========================================================

create policy "Read own connections"
on public.connections for select
using (
  requester_id = (select auth.uid())
  or addressee_id = (select auth.uid())
);

create policy "Create connection request"
on public.connections for insert
to authenticated
with check (
  requester_id = (select auth.uid())
  and requester_id <> addressee_id
);

create policy "Participants update connection"
on public.connections for update
using (
  requester_id = (select auth.uid())
  or addressee_id = (select auth.uid())
)
with check (
  requester_id = (select auth.uid())
  or addressee_id = (select auth.uid())
);

create policy "Manage own blocks"
on public.user_blocks for all
using (blocker_id = (select auth.uid()))
with check (
  blocker_id = (select auth.uid())
  and blocker_id <> blocked_id
);

-- =========================================================
-- MESSAGING
-- =========================================================

create policy "Conversation members read conversations"
on public.conversations for select
using (public.is_conversation_member(id));

create policy "Conversation members read membership list"
on public.conversation_members for select
using (public.is_conversation_member(conversation_id));

create policy "Conversation members read messages"
on public.messages for select
using (public.is_conversation_member(conversation_id));

create policy "Conversation members read mentions"
on public.message_mentions for select
using (
  exists (
    select 1
    from public.messages m
    where m.id = message_id
      and public.is_conversation_member(m.conversation_id)
  )
);

-- Do not add direct client insert policies for conversations,
-- conversation_members or messages yet. Use secure RPCs that
-- enforce privacy, block checks and project membership.

-- =========================================================
-- NOTIFICATIONS
-- =========================================================

create policy "Read own notifications"
on public.notifications for select
using (user_id = (select auth.uid()));

create policy "Update own notifications"
on public.notifications for update
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

-- No client insert/delete policy for notifications.
-- Trusted functions create notifications.
```

> **Security Warning:** Row-level `UPDATE` policies govern **which rows** can be edited, not **which columns** can be altered. Sensitive tables must additionally lock down column grants (see Section 10) and route state transitions through `SECURITY DEFINER` RPCs.

---

## 8. Migration 006 — Supabase Storage Buckets & Policies

Store as `supabase/migrations/006_storage.sql`.

### Bucket Layout

| Bucket | Public? | Path Convention | Purpose |
| :--- | :--- | :--- | :--- |
| `avatars` | Yes | `avatars/<user-id>/avatar.webp` | User profile photos |
| `project-covers` | Yes | `project-covers/<project-id>/cover.webp` | Project cover images |
| `join-documents` | **No** | `join-documents/<project-id>/<applicant-user-id>/resume.pdf` | Private CVs and resumes |
| `task-files` | **No** (optional) | `task-files/<project-id>/<task-id>/file.pdf` | Private task attachments |

```sql
-- Public avatar and project-cover images.
insert into storage.buckets (id, name, public)
values
  ('avatars', 'avatars', true),
  ('project-covers', 'project-covers', true),
  ('join-documents', 'join-documents', false),
  ('task-files', 'task-files', false)
on conflict (id) do nothing;

-- Users upload files only under their own avatar folder.
create policy "Upload own avatar"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Update own avatar"
on storage.objects for update
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Upload project cover as owner"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'project-covers'
  and exists (
    select 1
    from public.projects p
    where p.id::text = (storage.foldername(name))[1]
      and p.owner_id = (select auth.uid())
  )
);

create policy "Update project cover as owner"
on storage.objects for update
to authenticated
using (
  bucket_id = 'project-covers'
  and exists (
    select 1
    from public.projects p
    where p.id::text = (storage.foldername(name))[1]
      and p.owner_id = (select auth.uid())
  )
)
with check (
  bucket_id = 'project-covers'
  and exists (
    select 1
    from public.projects p
    where p.id::text = (storage.foldername(name))[1]
      and p.owner_id = (select auth.uid())
  )
);

-- Applicant uploads a CV only into their own application folder.
create policy "Applicant uploads own CV"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'join-documents'
  and (storage.foldername(name))[2] = (select auth.uid())::text
  and exists (
    select 1
    from public.projects p
    where p.id::text = (storage.foldername(name))[1]
  )
);

-- Applicant and project owner can read the CV.
create policy "Applicant or project owner reads CV"
on storage.objects for select
to authenticated
using (
  bucket_id = 'join-documents'
  and exists (
    select 1
    from public.join_requests jr
    join public.projects p on p.id = jr.project_id
    where p.id::text = (storage.foldername(name))[1]
      and jr.applicant_id::text = (storage.foldername(name))[2]
      and (
        jr.applicant_id = (select auth.uid())
        or p.owner_id = (select auth.uid())
      )
  )
);
```

### Private File Rules
* Never generate permanent public URLs for `join-documents`; use authenticated downloads or short-lived signed URLs after verifying authorization.
* Validate file size and MIME type in application code before uploading.
* Add explicit `DELETE` policies and scoped `task-files` policies before enabling deletions or task attachments—never grant broad bucket-wide reads to all project members.

---

## 9. How the Three Algorithms Integrate with the Database

PostgreSQL stores and filters the underlying relational data; **server-side JavaScript** under `lib/algorithms/` computes the rankings and scores (no complex scoring SQL, and no external AI APIs).

| Algorithm | Module Path | Database Inputs | Output |
| :--- | :--- | :--- | :--- |
| **1. Task Member Recommendation** | `lib/algorithms/taskRecommendation.js` | Active `project_members`, `profile_skills`, `member_experiences` + `experience_skills`, `task_required_skills`, submission & deadline history | Ranked active project members + human-readable reasons |
| **2. Project Recommendation** | `lib/algorithms/projectRecommendation.js` | User `profile_skills`, interests/categories, `profiles.bio`, eligible public non-archived `projects` | Ranked discoverable public projects (`0–100`) |
| **3. Project Health & Risk** | `lib/algorithms/projectHealth.js` | `tasks` (`deadline`, `status`, `updated_at`), `task_completion_submissions` (`submitted_at`, `status`), `task_assignees` workload distribution | Risk score (`0–100`), health label, explained indicators, suggested actions |

### Scoring Formulas

1. **Task Member Recommendation:**
   $$\text{Score} = 0.50S + 0.30E + 0.20R$$
   Where $S$ = skill match, $E$ = relevance of verified experience (`member_experiences` / `experience_skills`), $R$ = completion reliability (e.g., on-time approved submissions vs. task deadlines). Output includes explanations such as *"Matches 4 of 5 required skills"*, *"Has completed 3 similar tasks"*, or *"Strong on-time completion record"*. Never auto-assigns members.

2. **Project Recommendation:**
   $$\text{ProjectMatch} = 0.50S + 0.30I + 0.20B$$
   Where $S$ = profile skill similarity, $I$ = interest/category match, $B$ = text relevance between user `bio` and project description (e.g., tokenization, stop-word removal, TF-IDF, cosine similarity in JS). Must exclude private and archived projects.

3. **Project Health & Risk Detection:**
   $$\text{Risk} = 0.35O + 0.25T + 0.20D + 0.20W$$
   Where $O$ = overdue task impact, $T$ = stalled task impact, $D$ = review delays, $W$ = workload imbalance. Initial status thresholds: `0–30` Healthy, `31–60` Needs Attention, `61–80` High Risk, `81–100` Critical. Validate component normalization with test datasets.

---

## 10. Mandatory SQL Hardening Before Frontend Writes

Apply these additional restrictions before enabling client write operations:

1. **Allow anonymous visitors to evaluate public-project read policies:**
   ```sql
   grant execute on function public.is_project_member(uuid) to anon;
   grant execute on function public.is_project_owner(uuid) to anon;
   ```
   *(Both return `false` when `auth.uid()` is `null`.)*

2. **Allow owners to insert initial roles during project creation** *(edits to openings still go through `update_project_role`)*:
   ```sql
   create policy "Owner creates project roles"
   on public.project_roles
   for insert
   to authenticated
   with check (public.is_project_owner(project_id));
   ```

3. **Protect task `status` and sensitive notification columns via column-level grants:**
   ```sql
   -- Prevent direct client edits to tasks.status or project_id/created_by.
   -- Status transitions must go through a controlled RPC.
   revoke update on public.tasks from authenticated;
   grant update (title, description, priority, deadline)
   on public.tasks to authenticated;

   -- Prevent users from tampering with notification payload fields.
   revoke update on public.notifications from authenticated;
   grant update (is_read) on public.notifications to authenticated;
   ```

4. **Restrict remaining direct writes to controlled RPCs:**
   * `join_requests`: use a dedicated `withdraw_join_request(p_request_id)` RPC rather than broad row updates.
   * `connections`: enforce valid state transitions (`pending → accepted | rejected | cancelled`) and prevent inverse duplicate pending/accepted rows.
   * `task_assignees`: manage assignments exclusively via owner RPCs that validate active membership, protect approved contributions, and log `task_activity`.
   * `task_activity` & `member_experiences`: strictly append-only via `SECURITY DEFINER` triggers/RPCs; zero direct client writes or deletes.
   * **Never expose `SUPABASE_SERVICE_ROLE_KEY` to browser code.**

---

## 11. PRD Reconciliation Notes (Items to Align During Implementation)

Cross-checking the starter SQL above against [prd.md](file:///c:/Users/Acer/Downloads/Collablab%20pages/collablab/prd.md) highlights a few schema details to finalize before production:

| Area | Starter SQL (Migrations 001–006) | PRD Requirement | Recommended Adjustment |
| :--- | :--- | :--- | :--- |
| **Project Statuses** | `'active'`, `'completed'`, `'archived'` | `Open`, `In Progress`, `Completed`, `Archived` ([PRD §6.3](file:///c:/Users/Acer/Downloads/Collablab%20pages/collablab/prd.md#L311-L323)) | Update `projects.status` check constraint to `('open', 'in_progress', 'completed', 'archived')` and update `submit_join_request` to allow `'open'` and `'in_progress'` projects |
| **Project Dates** | `published_at` | `start_date`, `target_completion_date` ([PRD §6.1](file:///c:/Users/Acer/Downloads/Collablab%20pages/collablab/prd.md#L292-L293)) | Add `start_date date` and `target_completion_date date` columns to `projects` |
| **Skills Category** | `skills(id, name)` | Skill name + **category** ([PRD §3.3](file:///c:/Users/Acer/Downloads/Collablab%20pages/collablab/prd.md#L175-L179)) | Add `category text not null` to `public.skills` |
| **Role Skills** | `project_roles` has no skill link table | Required skills & preferred skills per role ([PRD §6.4](file:///c:/Users/Acer/Downloads/Collablab%20pages/collablab/prd.md#L342-L343)) | Add `project_role_skills(role_id, skill_id, requirement_type check ('required','preferred'))` |
| **Task Creation Permissions** | Policy allows any `is_project_member` to create tasks | Only **Project Owner** creates tasks ([PRD §2.2, §9.2](file:///c:/Users/Acer/Downloads/Collablab%20pages/collablab/prd.md#L473-L475)) | Tighten `"Project members create tasks"` to `public.is_project_owner(project_id)` and scope member `UPDATE` strictly to permitted status transitions via RPC |
| **CV Requirement** | `p_resume_path text default null` | CV/resume attachment required on application ([PRD §7.1](file:///c:/Users/Acer/Downloads/Collablab%20pages/collablab/prd.md#L368-L374)) | Enforce non-empty `p_resume_path` in `submit_join_request` if mandatory at launch |
| **Auth Profile Bootstrap** | Not included in `001–006` | Profile created after registration ([PRD §3.1](file:///c:/Users/Acer/Downloads/Collablab%20pages/collablab/prd.md#L149)) | Add `after insert on auth.users` trigger (plus `user_preferences` initialization) or transactional onboarding RPC |
| **Inverse Connections** | `unique (requester_id, addressee_id)` | Prevent duplicate pending requests in either direction ([PRD §12](file:///c:/Users/Acer/Downloads/Collablab%20pages/collablab/prd.md#L671)) | Add unique index on `(least(requester_id, addressee_id), greatest(requester_id, addressee_id)) where status in ('pending', 'accepted')` |
| **Single Group Chat per Project** | `conversations(type, project_id)` | Every project has one project group chat ([PRD §14](file:///c:/Users/Acer/Downloads/Collablab%20pages/collablab/prd.md#L705)) | Add `create unique index one_chat_per_project on public.conversations(project_id) where type = 'project'` and auto-sync membership when `project_members` changes |

---

## 12. JavaScript Integration Examples (Next.js)

Install the Supabase client:

```bash
npm install @supabase/supabase-js
```

### Browser Client (`lib/supabase/client.js`)

```javascript
import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);
```

> For Server Components, Route Handlers, and Server Actions, create a server-side Supabase client bound to the user's authenticated session cookies. Never expose the service-role key to the browser.

### Core Database Calls

```javascript
import { supabase } from "@/lib/supabase/client";

// 1. Submit a project application
export async function applyToProject({
  projectId,
  roleId,
  coverLetter,
  resumePath,
  portfolioUrl,
}) {
  const { data, error } = await supabase.rpc("submit_join_request", {
    p_project_id: projectId,
    p_role_id: roleId,
    p_cover_letter: coverLetter,
    p_resume_path: resumePath,
    p_portfolio_url: portfolioUrl,
  });

  if (error) throw error;
  return data;
}

// 2. Approve a project application
export async function approveApplication(requestId) {
  const { error } = await supabase.rpc("approve_join_request", {
    p_request_id: requestId,
  });

  if (error) throw error;
}

// 3. Change role openings / recruitment status
export async function updateRole({ roleId, openings, isOpen }) {
  const { error } = await supabase.rpc("update_project_role", {
    p_role_id: roleId,
    p_openings: openings,
    p_is_open: isOpen,
  });

  if (error) throw error;
}

// 4. Retrieve open roles with remaining capacity
export async function getProjectRoles(projectId) {
  const { data, error } = await supabase
    .from("project_role_availability")
    .select("*")
    .eq("project_id", projectId)
    .eq("is_open", true)
    .gt("available", 0);

  if (error) throw error;
  return data;
}

// 5. Submit task completion
export async function submitTaskCompletion(taskId, note) {
  const { data, error } = await supabase.rpc("submit_task_completion", {
    p_task_id: taskId,
    p_submission_note: note,
  });

  if (error) throw error;
  return data;
}
```

---

## 13. Suggested Project & Migration Structure

```text
collablab/
├── app/
│   ├── (auth)/
│   ├── (public)/
│   ├── dashboard/
│   ├── projects/
│   └── profile/
├── lib/
│   ├── supabase/
│   │   ├── client.js
│   │   └── server.js
│   ├── algorithms/
│   │   ├── taskRecommendation.js
│   │   ├── projectRecommendation.js
│   │   └── projectHealth.js
│   └── validations/
├── supabase/
│   ├── migrations/
│   │   ├── 001_core_schema.sql
│   │   ├── 002_indexes_helpers.sql
│   │   ├── 003_project_recruitment.sql
│   │   ├── 004_task_completion.sql
│   │   ├── 005_rls_policies.sql
│   │   └── 006_storage.sql
│   └── seed.sql
├── database.md
└── prd.md
```

---

## 14. Database Verification & Test Matrix

Verify these database behaviors directly (via SQL / Supabase tests) before wiring UI pages:

| Test Case | Expected Database Result |
| :--- | :--- |
| Anonymous visitor reads a public project | Public details and active team roster are returned |
| Anonymous visitor queries `tasks` of a public project | Access denied (0 rows / RLS blocked) |
| Logged-in non-member reads project chat | Access denied |
| Active member reads project chat | Access granted |
| Owner creates a project | `project_members` row (`membership_type = 'owner'`, `project_role_id = null`) auto-created |
| Owner creates a role without specifying openings | Defaults to `1` |
| Role has 2 openings; 1st applicant approved | `project_role_availability.available` becomes `1` |
| Role has 2 openings; 2nd applicant approved | `available` becomes `0`; excluded from available role selector |
| Owner lowers `openings` below active member count | Transaction raises exception and rejects update |
| Owner closes recruitment (`is_open = false`) | Role is blocked in `submit_join_request` and `approve_join_request` |
| Applicant submits a second `pending` application | Rejected by `one_pending_application_per_project` index & RPC |
| Owner rejects an application | Status becomes `'rejected'`; **zero** notification rows created |
| Applicant reapplies after rejection | Allowed if role is open and has `available > 0` |
| Two concurrent approvals target the final opening | `FOR UPDATE` row lock serializes them; only one succeeds |
| 1 of 2 task assignees submits completion | Task moves to `'review'`, not `'done'` |
| 1st assignee approved, 2nd still pending | Task remains `'in_progress'` / `'review'`, not `'done'` |
| Both assignees approved | Task automatically transitions to `'done'` |
| Owner approves completion | `member_experiences` + `experience_skills` created |
| Ordinary client attempts direct `INSERT` into `member_experiences` | Rejected by RLS |

---

## 15. Remaining Work Before Production Readiness

Migrations `001–006` establish the relational core, recruitment locking, completion verification, baseline RLS, and Storage setup. Before shipping to production, implement and test the remaining database modules:

1. **Transactional project creation & editing:** RPC to create a project alongside its initial roles and project group conversation atomically, plus safe project metadata updates.
2. **Controlled task assignment RPCs:** Validate active project membership, prevent duplicate assignments, forbid removing assignees whose submissions are already `'approved'`, and log changes to `task_activity`.
3. **Automatic `task_activity` triggers:** Emit immutable audit rows for task creation, status changes, priority changes, deadline changes, and assignment changes.
4. **Secure messaging RPCs:** Create direct and project conversations, send/edit/soft-delete messages, parse `@mentions` into `message_mentions` + notifications, and enforce `user_preferences.message_privacy` (`everyone`, `connections`, `nobody`) and bidirectional `user_blocks`.
5. **Connection transition RPCs:** Prevent inverse duplicate pending/accepted connections, enforce valid state transitions (`pending → accepted | rejected | cancelled`), and emit connection notifications respecting preferences.
6. **Project health & analytics queries:** Server-side queries/views feeding overdue tasks, stalled tasks, review delays, and per-member workload without exposing excluded trend/export features.
7. **Scoped recommendation data loaders:** Server-side queries returning only active members for task recommendations and eligible public non-archived projects for project recommendations.
8. **Full RLS & Storage security audit:** Test every table, RPC, column grant, and Storage bucket across 6 personas: anonymous visitor, authenticated non-member, applicant, active member, owner, and blocked user.
