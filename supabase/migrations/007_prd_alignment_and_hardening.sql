-- =========================================================
-- COLLABLAB | MIGRATION 007
-- PRD Alignment, Auth Profile Bootstrap, and Security Hardening
-- Run this in Supabase Dashboard -> SQL Editor AFTER 001-006.
-- =========================================================

-- ---------------------------------------------------------
-- 1. ANONYMOUS ACCESS FOR PUBLIC-PROJECT RLS HELPERS
-- ---------------------------------------------------------
-- Public project & role policies call these helpers; they
-- safely return false when auth.uid() is null.

grant execute on function public.is_project_member(uuid) to anon;
grant execute on function public.is_project_owner(uuid) to anon;

-- ---------------------------------------------------------
-- 2. SKILLS CATEGORY & CONTROLLED SKILL CREATION RPC
-- ---------------------------------------------------------

alter table public.skills
  add column if not exists category text not null default 'General';

create or replace function public.get_or_create_skill(
  p_name text,
  p_category text default 'Other'
)
returns public.skills
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clean_name text;
  v_clean_category text;
  v_skill public.skills%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  v_clean_name := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_clean_category := coalesce(nullif(trim(p_category), ''), 'Other');

  if length(v_clean_name) < 2 or length(v_clean_name) > 50 then
    raise exception 'Skill name must be between 2 and 50 characters';
  end if;

  select *
  into v_skill
  from public.skills
  where lower(name) = lower(v_clean_name)
  limit 1;

  if found then
    return v_skill;
  end if;

  insert into public.skills (name, category)
  values (v_clean_name, v_clean_category)
  on conflict (name) do update set name = excluded.name
  returning * into v_skill;

  return v_skill;
end;
$$;

revoke all on function public.get_or_create_skill(text, text) from public;
grant execute on function public.get_or_create_skill(text, text) to authenticated;

-- ---------------------------------------------------------
-- 3. PROFILE BOOTSTRAP ON AUTH SIGNUP + INSERT/AVATAR POLICIES
-- ---------------------------------------------------------

drop policy if exists "Insert own profile" on public.profiles;
create policy "Insert own profile"
on public.profiles for insert
to authenticated
with check (id = (select auth.uid()));

drop policy if exists "Delete own avatar" on storage.objects;
create policy "Delete own avatar"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_raw_username text;
  v_base_username text;
  v_final_username text;
  v_full_name text;
begin
  v_raw_username := lower(trim(coalesce(new.raw_user_meta_data->>'username', '')));
  v_base_username := regexp_replace(v_raw_username, '[^a-z0-9_]', '', 'g');

  if length(v_base_username) < 3 then
    v_base_username := 'user_' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;

  v_base_username := left(v_base_username, 24);
  v_final_username := v_base_username;

  if exists (select 1 from public.profiles where username = v_final_username) then
    v_final_username := left(v_base_username, 15) || '_' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;

  v_full_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    split_part(coalesce(new.email, 'Member'), '@', 1)
  );

  insert into public.profiles (id, username, full_name)
  values (new.id, v_final_username, v_full_name)
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();

-- Backfill profiles/preferences for any users created before this trigger existed.
insert into public.profiles (id, username, full_name)
select
  u.id,
  case
    when length(regexp_replace(lower(trim(coalesce(u.raw_user_meta_data->>'username', ''))), '[^a-z0-9_]', '', 'g')) >= 3
      and not exists (
        select 1 from public.profiles p2
        where p2.username = left(regexp_replace(lower(trim(coalesce(u.raw_user_meta_data->>'username', ''))), '[^a-z0-9_]', '', 'g'), 24)
      )
    then left(regexp_replace(lower(trim(coalesce(u.raw_user_meta_data->>'username', ''))), '[^a-z0-9_]', '', 'g'), 24)
    else 'user_' || substr(replace(u.id::text, '-', ''), 1, 8)
  end,
  coalesce(
    nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
    split_part(coalesce(u.email, 'Member'), '@', 1)
  )
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict do nothing;

insert into public.user_preferences (user_id)
select p.id
from public.profiles p
where not exists (select 1 from public.user_preferences up where up.user_id = p.id)
on conflict do nothing;

-- ---------------------------------------------------------
-- 4. PROJECT STATUSES, DATES, AND ROLE SKILLS (PRD ALIGNMENT)
-- ---------------------------------------------------------

alter table public.projects drop constraint if exists projects_status_check;

update public.projects
set status = 'open'
where status = 'active';

alter table public.projects
  alter column status set default 'open',
  add constraint projects_status_check
    check (status in ('open', 'in_progress', 'completed', 'archived'));

alter table public.projects
  add column if not exists start_date date,
  add column if not exists target_completion_date date;

drop policy if exists "Owner creates project roles" on public.project_roles;
create policy "Owner creates project roles"
on public.project_roles
for insert
to authenticated
with check (public.is_project_owner(project_id));

create table if not exists public.project_role_skills (
  role_id uuid not null references public.project_roles(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete cascade,
  requirement_type text not null default 'required'
    check (requirement_type in ('required', 'preferred')),
  primary key (role_id, skill_id)
);

alter table public.project_role_skills enable row level security;

drop policy if exists "Read role skills for visible projects" on public.project_role_skills;
create policy "Read role skills for visible projects"
on public.project_role_skills for select
using (
  exists (
    select 1
    from public.project_roles r
    join public.projects p on p.id = r.project_id
    where r.id = role_id
      and (
        p.visibility = 'public'
        or public.is_project_member(p.id)
      )
  )
);

drop policy if exists "Owner manages role skills" on public.project_role_skills;
create policy "Owner manages role skills"
on public.project_role_skills for all
to authenticated
using (
  exists (
    select 1
    from public.project_roles r
    where r.id = role_id
      and public.is_project_owner(r.project_id)
  )
)
with check (
  exists (
    select 1
    from public.project_roles r
    where r.id = role_id
      and public.is_project_owner(r.project_id)
  )
);

-- Update submit_join_request to support 'open' & 'in_progress'
-- projects and require a CV/resume path per PRD 7.1.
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

  if length(trim(coalesce(p_resume_path, ''))) = 0 then
    raise exception 'CV or resume attachment is required';
  end if;

  select p.owner_id
  into v_owner_id
  from public.projects p
  where p.id = p_project_id
    and p.visibility = 'public'
    and p.status in ('open', 'in_progress');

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
    trim(p_resume_path),
    nullif(trim(coalesce(p_portfolio_url, '')), '')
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

-- Controlled withdrawal RPC
create or replace function public.withdraw_join_request(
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

  if v_request.applicant_id is distinct from auth.uid() then
    raise exception 'Only the applicant can withdraw this application';
  end if;

  if v_request.status <> 'pending' then
    raise exception 'Only pending applications can be withdrawn';
  end if;

  update public.join_requests
  set status = 'withdrawn',
      updated_at = now()
  where id = p_request_id;
end;
$$;

revoke all on function public.withdraw_join_request(uuid) from public;
grant execute on function public.withdraw_join_request(uuid) to authenticated;

drop policy if exists "Applicant withdraws own pending request" on public.join_requests;

-- ---------------------------------------------------------
-- 5. TASK, NOTIFICATION, CONNECTION & CHAT HARDENING
-- ---------------------------------------------------------

-- Only project owners create tasks (PRD 9.2)
drop policy if exists "Project members create tasks" on public.tasks;
drop policy if exists "Project owner creates tasks" on public.tasks;
create policy "Project owner creates tasks"
on public.tasks for insert
to authenticated
with check (
  created_by = (select auth.uid())
  and public.is_project_owner(project_id)
);

-- Protect tasks.status from arbitrary direct client updates
revoke update on public.tasks from authenticated;
grant update (title, description, priority, deadline)
on public.tasks to authenticated;

-- Protect notification payload fields; users can only toggle is_read
revoke update on public.notifications from authenticated;
grant update (is_read)
on public.notifications to authenticated;

-- Prevent duplicate/inverse pending or accepted connection rows
alter table public.connections
  drop constraint if exists connections_requester_id_addressee_id_key;

create unique index if not exists unique_active_or_pending_connection
on public.connections (
  least(requester_id, addressee_id),
  greatest(requester_id, addressee_id)
)
where status in ('pending', 'accepted');

-- Ensure at most one group chat per project
create unique index if not exists one_chat_per_project
on public.conversations(project_id)
where type = 'project';

-- =========================================================
-- END MIGRATION 007
-- =========================================================
