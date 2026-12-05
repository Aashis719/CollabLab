-- =========================================================
-- COLLABLAB | MIGRATION 008
-- Controlled Task Management, Activity History, and Membership RPCs
-- Run this in Supabase Dashboard -> SQL Editor AFTER 007.
-- =========================================================

-- ---------------------------------------------------------
-- 1. CREATE TASK (OWNER ONLY) WITH REQUIRED SKILLS & ASSIGNEES
-- ---------------------------------------------------------

create or replace function public.create_project_task(
  p_project_id uuid,
  p_title text,
  p_description text default null,
  p_priority text default 'medium',
  p_deadline timestamptz default null,
  p_skill_ids uuid[] default '{}'::uuid[],
  p_assignee_ids uuid[] default '{}'::uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_task_id uuid;
  v_clean_title text;
  v_skill_id uuid;
  v_assignee_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_project_owner(p_project_id) then
    raise exception 'Only the project owner can create tasks';
  end if;

  v_clean_title := trim(coalesce(p_title, ''));
  if length(v_clean_title) < 2 or length(v_clean_title) > 150 then
    raise exception 'Task title must be between 2 and 150 characters';
  end if;

  if p_priority not in ('low', 'medium', 'high', 'urgent') then
    raise exception 'Invalid task priority';
  end if;

  insert into public.tasks (
    project_id,
    created_by,
    title,
    description,
    status,
    priority,
    deadline
  )
  values (
    p_project_id,
    v_user_id,
    v_clean_title,
    nullif(trim(coalesce(p_description, '')), ''),
    'todo',
    p_priority,
    p_deadline
  )
  returning id into v_task_id;

  insert into public.task_activity (task_id, actor_id, event_type, details)
  values (
    v_task_id,
    v_user_id,
    'task_created',
    jsonb_build_object('title', v_clean_title, 'priority', p_priority)
  );

  if p_skill_ids is not null then
    foreach v_skill_id in array p_skill_ids
    loop
      insert into public.task_required_skills (task_id, skill_id)
      values (v_task_id, v_skill_id)
      on conflict do nothing;
    end loop;
  end if;

  if p_assignee_ids is not null then
    foreach v_assignee_id in array p_assignee_ids
    loop
      if not exists (
        select 1
        from public.project_members pm
        where pm.project_id = p_project_id
          and pm.user_id = v_assignee_id
          and pm.status = 'active'
      ) then
        raise exception 'All assignees must be active members of this project';
      end if;

      insert into public.task_assignees (task_id, user_id)
      values (v_task_id, v_assignee_id)
      on conflict do nothing;

      if found then
        insert into public.task_activity (task_id, actor_id, event_type, details)
        values (
          v_task_id,
          v_user_id,
          'assignee_added',
          jsonb_build_object('assignee_id', v_assignee_id)
        );

        if v_assignee_id <> v_user_id then
          insert into public.notifications (
            user_id, actor_id, type, title, body, entity_type, entity_id
          )
          values (
            v_assignee_id,
            v_user_id,
            'task_assigned',
            'New task assigned',
            'You were assigned to task: ' || v_clean_title,
            'task',
            v_task_id
          );
        end if;
      end if;
    end loop;
  end if;

  return v_task_id;
end;
$$;

-- ---------------------------------------------------------
-- 2. UPDATE TASK DETAILS, PRIORITY, DEADLINE & REQUIRED SKILLS
-- ---------------------------------------------------------

create or replace function public.update_project_task(
  p_task_id uuid,
  p_title text,
  p_description text default null,
  p_priority text default 'medium',
  p_deadline timestamptz default null,
  p_skill_ids uuid[] default '{}'::uuid[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_task public.tasks%rowtype;
  v_clean_title text;
  v_clean_desc text;
  v_skill_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_task
  from public.tasks
  where id = p_task_id
  for update;

  if not found then
    raise exception 'Task not found';
  end if;

  if not public.is_project_owner(v_task.project_id) then
    raise exception 'Only the project owner can edit task details';
  end if;

  v_clean_title := trim(coalesce(p_title, ''));
  v_clean_desc := nullif(trim(coalesce(p_description, '')), '');

  if length(v_clean_title) < 2 or length(v_clean_title) > 150 then
    raise exception 'Task title must be between 2 and 150 characters';
  end if;

  if p_priority not in ('low', 'medium', 'high', 'urgent') then
    raise exception 'Invalid task priority';
  end if;

  update public.tasks
  set title = v_clean_title,
      description = v_clean_desc,
      priority = p_priority,
      deadline = p_deadline,
      updated_at = now()
  where id = p_task_id;

  if v_task.priority is distinct from p_priority then
    insert into public.task_activity (task_id, actor_id, event_type, details)
    values (
      p_task_id,
      v_user_id,
      'priority_changed',
      jsonb_build_object('from', v_task.priority, 'to', p_priority)
    );
  end if;

  if v_task.deadline is distinct from p_deadline then
    insert into public.task_activity (task_id, actor_id, event_type, details)
    values (
      p_task_id,
      v_user_id,
      'deadline_changed',
      jsonb_build_object('from', v_task.deadline, 'to', p_deadline)
    );
  end if;

  delete from public.task_required_skills where task_id = p_task_id;

  if p_skill_ids is not null then
    foreach v_skill_id in array p_skill_ids
    loop
      insert into public.task_required_skills (task_id, skill_id)
      values (p_task_id, v_skill_id)
      on conflict do nothing;
    end loop;
  end if;
end;
$$;

-- ---------------------------------------------------------
-- 3. CONTROLLED TASK STATUS TRANSITION (BLOCKS FAKE DONE)
-- ---------------------------------------------------------

create or replace function public.update_task_status(
  p_task_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_task public.tasks%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_status = 'done' then
    raise exception 'Tasks become Done only after all assigned members are approved by the owner';
  end if;

  if p_status not in ('todo', 'in_progress', 'review') then
    raise exception 'Invalid task status';
  end if;

  select * into v_task
  from public.tasks
  where id = p_task_id
  for update;

  if not found then
    raise exception 'Task not found';
  end if;

  if not public.is_project_member(v_task.project_id) then
    raise exception 'Only active project members can update task status';
  end if;

  if v_task.status = 'done' and not public.is_project_owner(v_task.project_id) then
    raise exception 'Completed tasks can only be reopened by the project owner';
  end if;

  if v_task.status = p_status then
    return;
  end if;

  update public.tasks
  set status = p_status,
      updated_at = now()
  where id = p_task_id;

  insert into public.task_activity (task_id, actor_id, event_type, details)
  values (
    p_task_id,
    v_user_id,
    'status_changed',
    jsonb_build_object('from', v_task.status, 'to', p_status)
  );
end;
$$;

-- ---------------------------------------------------------
-- 4. ASSIGN & UNASSIGN TASK MEMBERS (PROTECTING APPROVED WORK)
-- ---------------------------------------------------------

create or replace function public.assign_task_member(
  p_task_id uuid,
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := auth.uid();
  v_task public.tasks%rowtype;
begin
  if v_actor_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_task
  from public.tasks
  where id = p_task_id
  for update;

  if not found then
    raise exception 'Task not found';
  end if;

  if not public.is_project_owner(v_task.project_id) then
    raise exception 'Only the project owner can assign members';
  end if;

  if not exists (
    select 1
    from public.project_members pm
    where pm.project_id = v_task.project_id
      and pm.user_id = p_user_id
      and pm.status = 'active'
  ) then
    raise exception 'Only active project members can be assigned';
  end if;

  if exists (
    select 1
    from public.task_assignees ta
    where ta.task_id = p_task_id
      and ta.user_id = p_user_id
  ) then
    raise exception 'Member is already assigned to this task';
  end if;

  insert into public.task_assignees (task_id, user_id)
  values (p_task_id, p_user_id);

  -- If the task had been Done, adding a new unapproved assignee reopens it.
  if v_task.status = 'done' then
    update public.tasks
    set status = 'in_progress', updated_at = now()
    where id = p_task_id;
  end if;

  insert into public.task_activity (task_id, actor_id, event_type, details)
  values (
    p_task_id,
    v_actor_id,
    'assignee_added',
    jsonb_build_object('assignee_id', p_user_id)
  );

  if p_user_id <> v_actor_id then
    insert into public.notifications (
      user_id, actor_id, type, title, body, entity_type, entity_id
    )
    values (
      p_user_id,
      v_actor_id,
      'task_assigned',
      'New task assigned',
      'You were assigned to task: ' || v_task.title,
      'task',
      p_task_id
    );
  end if;
end;
$$;

create or replace function public.unassign_task_member(
  p_task_id uuid,
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := auth.uid();
  v_task public.tasks%rowtype;
  v_sub_status text;
  v_all_approved boolean;
begin
  if v_actor_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_task
  from public.tasks
  where id = p_task_id
  for update;

  if not found then
    raise exception 'Task not found';
  end if;

  if not public.is_project_owner(v_task.project_id) then
    raise exception 'Only the project owner can remove assignees';
  end if;

  select status into v_sub_status
  from public.task_completion_submissions
  where task_id = p_task_id
    and user_id = p_user_id;

  if v_sub_status = 'approved' then
    raise exception 'Cannot remove an assignee whose contribution has already been approved';
  end if;

  delete from public.task_completion_submissions
  where task_id = p_task_id
    and user_id = p_user_id
    and status <> 'approved';

  delete from public.task_assignees
  where task_id = p_task_id
    and user_id = p_user_id;

  if not found then
    raise exception 'Assignee record not found';
  end if;

  insert into public.task_activity (task_id, actor_id, event_type, details)
  values (
    p_task_id,
    v_actor_id,
    'assignee_removed',
    jsonb_build_object('assignee_id', p_user_id)
  );

  select
    exists (
      select 1 from public.task_assignees ta where ta.task_id = p_task_id
    )
    and not exists (
      select 1
      from public.task_assignees ta
      left join public.task_completion_submissions s
        on s.task_id = ta.task_id and s.user_id = ta.user_id
      where ta.task_id = p_task_id
        and coalesce(s.status, '') <> 'approved'
    )
  into v_all_approved;

  if v_all_approved then
    update public.tasks
    set status = 'done', updated_at = now()
    where id = p_task_id;
  end if;
end;
$$;

-- ---------------------------------------------------------
-- 5. SAFE TASK DELETE & MEMBERSHIP LEAVE / REMOVE RPCS
-- ---------------------------------------------------------

create or replace function public.delete_project_task(
  p_task_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select project_id into v_project_id
  from public.tasks
  where id = p_task_id
  for update;

  if not found then
    raise exception 'Task not found';
  end if;

  if not public.is_project_owner(v_project_id) then
    raise exception 'Only the project owner can delete tasks';
  end if;

  if exists (
    select 1 from public.member_experiences where task_id = p_task_id
  ) then
    raise exception 'Cannot delete a task that has verified member experiences';
  end if;

  delete from public.tasks where id = p_task_id;
end;
$$;

create or replace function public.remove_project_member(
  p_project_id uuid,
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_membership public.project_members%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_project_owner(p_project_id) then
    raise exception 'Only the project owner can remove project members';
  end if;

  select * into v_membership
  from public.project_members
  where project_id = p_project_id
    and user_id = p_user_id
    and status = 'active'
  for update;

  if not found then
    raise exception 'Active project member not found';
  end if;

  if v_membership.membership_type = 'owner' then
    raise exception 'Project owner cannot be removed';
  end if;

  update public.project_members
  set status = 'removed',
      updated_at = now()
  where id = v_membership.id;
end;
$$;

create or replace function public.leave_project(
  p_project_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_membership public.project_members%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_membership
  from public.project_members
  where project_id = p_project_id
    and user_id = v_user_id
    and status = 'active'
  for update;

  if not found then
    raise exception 'Active membership not found';
  end if;

  if v_membership.membership_type = 'owner' then
    raise exception 'Project owner cannot leave their own project';
  end if;

  update public.project_members
  set status = 'left',
      updated_at = now()
  where id = v_membership.id;
end;
$$;

revoke all on function public.create_project_task(uuid, text, text, text, timestamptz, uuid[], uuid[]) from public;
revoke all on function public.update_project_task(uuid, text, text, text, timestamptz, uuid[]) from public;
revoke all on function public.update_task_status(uuid, text) from public;
revoke all on function public.assign_task_member(uuid, uuid) from public;
revoke all on function public.unassign_task_member(uuid, uuid) from public;
revoke all on function public.delete_project_task(uuid) from public;
revoke all on function public.remove_project_member(uuid, uuid) from public;
revoke all on function public.leave_project(uuid) from public;

grant execute on function public.create_project_task(uuid, text, text, text, timestamptz, uuid[], uuid[]) to authenticated;
grant execute on function public.update_project_task(uuid, text, text, text, timestamptz, uuid[]) to authenticated;
grant execute on function public.update_task_status(uuid, text) to authenticated;
grant execute on function public.assign_task_member(uuid, uuid) to authenticated;
grant execute on function public.unassign_task_member(uuid, uuid) to authenticated;
grant execute on function public.delete_project_task(uuid) to authenticated;
grant execute on function public.remove_project_member(uuid, uuid) to authenticated;
grant execute on function public.leave_project(uuid) to authenticated;

-- =========================================================
-- END MIGRATION 008
-- =========================================================
