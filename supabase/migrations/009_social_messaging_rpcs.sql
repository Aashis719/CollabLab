-- =========================================================
-- COLLABLAB | MIGRATION 009
-- Connections, User Blocks, Direct Messaging, Project Group Chat & Mentions
-- Run this in Supabase Dashboard -> SQL Editor AFTER 008.
-- =========================================================

-- ---------------------------------------------------------
-- 1. CONNECTIONS RPCS (STATE TRANSITIONS & PREFERENCES)
-- ---------------------------------------------------------

drop policy if exists "Create connection request" on public.connections;
drop policy if exists "Participants update connection" on public.connections;

create or replace function public.send_connection_request(
  p_addressee_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_conn_id uuid;
  v_notify boolean;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_addressee_id is null or p_addressee_id = v_user_id then
    raise exception 'Cannot send a connection request to yourself';
  end if;

  if not exists (select 1 from public.profiles where id = p_addressee_id) then
    raise exception 'User profile not found';
  end if;

  if exists (
    select 1
    from public.user_blocks ub
    where (ub.blocker_id = v_user_id and ub.blocked_id = p_addressee_id)
       or (ub.blocker_id = p_addressee_id and ub.blocked_id = v_user_id)
  ) then
    raise exception 'Cannot connect with this user due to block settings';
  end if;

  if exists (
    select 1
    from public.connections c
    where (
      (c.requester_id = v_user_id and c.addressee_id = p_addressee_id)
      or
      (c.requester_id = p_addressee_id and c.addressee_id = v_user_id)
    )
    and c.status in ('pending', 'accepted')
  ) then
    raise exception 'A pending or accepted connection already exists';
  end if;

  insert into public.connections (requester_id, addressee_id, status)
  values (v_user_id, p_addressee_id, 'pending')
  returning id into v_conn_id;

  select coalesce(up.connection_notifications, true)
  into v_notify
  from public.user_preferences up
  where up.user_id = p_addressee_id;

  if coalesce(v_notify, true) then
    insert into public.notifications (
      user_id, actor_id, type, title, body, entity_type, entity_id
    )
    values (
      p_addressee_id,
      v_user_id,
      'connection_request',
      'New connection request',
      'Someone sent you a connection request.',
      'connection',
      v_conn_id
    );
  end if;

  return v_conn_id;
end;
$$;

create or replace function public.respond_connection_request(
  p_connection_id uuid,
  p_action text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_conn public.connections%rowtype;
  v_notify boolean;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_action not in ('accept', 'reject', 'cancel') then
    raise exception 'Invalid connection action';
  end if;

  select * into v_conn
  from public.connections
  where id = p_connection_id
  for update;

  if not found or v_conn.status <> 'pending' then
    raise exception 'Pending connection request not found';
  end if;

  if p_action in ('accept', 'reject') then
    if v_conn.addressee_id <> v_user_id then
      raise exception 'Only the recipient can accept or reject this request';
    end if;

    update public.connections
    set status = case when p_action = 'accept' then 'accepted' else 'rejected' end,
        updated_at = now()
    where id = p_connection_id;

    if p_action = 'accept' then
      select coalesce(up.connection_notifications, true)
      into v_notify
      from public.user_preferences up
      where up.user_id = v_conn.requester_id;

      if coalesce(v_notify, true) then
        insert into public.notifications (
          user_id, actor_id, type, title, body, entity_type, entity_id
        )
        values (
          v_conn.requester_id,
          v_user_id,
          'connection_accepted',
          'Connection request accepted',
          'Your connection request was accepted.',
          'connection',
          p_connection_id
        );
      end if;
    end if;
  else
    if v_conn.requester_id <> v_user_id then
      raise exception 'Only the sender can cancel this request';
    end if;

    update public.connections
    set status = 'cancelled',
        updated_at = now()
    where id = p_connection_id;
  end if;
end;
$$;

-- ---------------------------------------------------------
-- 2. USER BLOCKING RPCS
-- ---------------------------------------------------------

create or replace function public.block_user(
  p_target_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_target_user_id is null or p_target_user_id = v_user_id then
    raise exception 'Cannot block yourself';
  end if;

  insert into public.user_blocks (blocker_id, blocked_id)
  values (v_user_id, p_target_user_id)
  on conflict do nothing;

  update public.connections
  set status = 'cancelled',
      updated_at = now()
  where (
    (requester_id = v_user_id and addressee_id = p_target_user_id)
    or
    (requester_id = p_target_user_id and addressee_id = v_user_id)
  )
  and status in ('pending', 'accepted');
end;
$$;

create or replace function public.unblock_user(
  p_target_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  delete from public.user_blocks
  where blocker_id = v_user_id
    and blocked_id = p_target_user_id;
end;
$$;

-- ---------------------------------------------------------
-- 3. DIRECT CONVERSATION & PROJECT GROUP CHAT RPCS
-- ---------------------------------------------------------

create or replace function public.get_or_create_direct_conversation(
  p_other_user_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_conv_id uuid;
  v_privacy text;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_other_user_id is null or p_other_user_id = v_user_id then
    raise exception 'Invalid recipient';
  end if;

  if not exists (select 1 from public.profiles where id = p_other_user_id) then
    raise exception 'Recipient not found';
  end if;

  if exists (
    select 1
    from public.user_blocks ub
    where (ub.blocker_id = v_user_id and ub.blocked_id = p_other_user_id)
       or (ub.blocker_id = p_other_user_id and ub.blocked_id = v_user_id)
  ) then
    raise exception 'Messaging is blocked between these users';
  end if;

  select coalesce(up.message_privacy, 'everyone')
  into v_privacy
  from public.user_preferences up
  where up.user_id = p_other_user_id;

  v_privacy := coalesce(v_privacy, 'everyone');

  if v_privacy = 'nobody' then
    raise exception 'This user does not accept direct messages';
  end if;

  if v_privacy = 'connections' then
    if not exists (
      select 1
      from public.connections c
      where (
        (c.requester_id = v_user_id and c.addressee_id = p_other_user_id)
        or
        (c.requester_id = p_other_user_id and c.addressee_id = v_user_id)
      )
      and c.status = 'accepted'
    ) then
      raise exception 'This user accepts direct messages from connections only';
    end if;
  end if;

  select c.id
  into v_conv_id
  from public.conversations c
  join public.conversation_members cm1
    on cm1.conversation_id = c.id and cm1.user_id = v_user_id and cm1.left_at is null
  join public.conversation_members cm2
    on cm2.conversation_id = c.id and cm2.user_id = p_other_user_id and cm2.left_at is null
  where c.type = 'direct'
  limit 1;

  if found then
    return v_conv_id;
  end if;

  insert into public.conversations (type, project_id, created_by)
  values ('direct', null, v_user_id)
  returning id into v_conv_id;

  insert into public.conversation_members (conversation_id, user_id, last_read_at)
  values
    (v_conv_id, v_user_id, now()),
    (v_conv_id, p_other_user_id, null);

  return v_conv_id;
end;
$$;

create or replace function public.ensure_project_conversation(
  p_project_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_conv_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_project_member(p_project_id) then
    raise exception 'Only active project members can access project group chat';
  end if;

  select id into v_conv_id
  from public.conversations
  where type = 'project'
    and project_id = p_project_id;

  if not found then
    insert into public.conversations (type, project_id, created_by)
    values ('project', p_project_id, v_user_id)
    on conflict (project_id) where type = 'project' do nothing
    returning id into v_conv_id;

    if v_conv_id is null then
      select id into v_conv_id
      from public.conversations
      where type = 'project'
        and project_id = p_project_id;
    end if;
  end if;

  -- Sync active & inactive project members into conversation_members.
  insert into public.conversation_members (conversation_id, user_id, left_at)
  select
    v_conv_id,
    pm.user_id,
    case when pm.status = 'active' then null else now() end
  from public.project_members pm
  where pm.project_id = p_project_id
  on conflict (conversation_id, user_id)
  do update set
    left_at = excluded.left_at;

  return v_conv_id;
end;
$$;

create or replace function public.sync_project_chat_member_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_conv_id uuid;
begin
  select id into v_conv_id
  from public.conversations
  where type = 'project'
    and project_id = new.project_id;

  if v_conv_id is null then
    return new;
  end if;

  insert into public.conversation_members (conversation_id, user_id, left_at)
  values (
    v_conv_id,
    new.user_id,
    case when new.status = 'active' then null else now() end
  )
  on conflict (conversation_id, user_id)
  do update set
    left_at = case when new.status = 'active' then null else now() end;

  return new;
end;
$$;

drop trigger if exists after_project_member_sync_chat on public.project_members;
create trigger after_project_member_sync_chat
after insert or update on public.project_members
for each row
execute function public.sync_project_chat_member_trigger();

-- ---------------------------------------------------------
-- 4. SEND, EDIT, SOFT-DELETE & READ TRACKING RPCS
-- ---------------------------------------------------------

create or replace function public.send_chat_message(
  p_conversation_id uuid,
  p_content text,
  p_reply_to_id uuid default null,
  p_mentioned_user_ids uuid[] default '{}'::uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_conv public.conversations%rowtype;
  v_clean_content text;
  v_other_user_id uuid;
  v_privacy text;
  v_message_id uuid;
  v_mention_uid uuid;
  v_member record;
  v_notified_ids uuid[] := '{}'::uuid[];
  v_notify boolean;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  v_clean_content := trim(coalesce(p_content, ''));
  if length(v_clean_content) = 0 or length(v_clean_content) > 4000 then
    raise exception 'Message must be between 1 and 4000 characters';
  end if;

  select * into v_conv
  from public.conversations
  where id = p_conversation_id;

  if not found then
    raise exception 'Conversation not found';
  end if;

  if not public.is_conversation_member(p_conversation_id) then
    raise exception 'You are not a member of this conversation';
  end if;

  if v_conv.type = 'project' then
    if not public.is_project_member(v_conv.project_id) then
      raise exception 'Only active project members can send messages here';
    end if;
  else
    select cm.user_id
    into v_other_user_id
    from public.conversation_members cm
    where cm.conversation_id = p_conversation_id
      and cm.user_id <> v_user_id
      and cm.left_at is null
    limit 1;

    if v_other_user_id is null then
      raise exception 'Recipient not available';
    end if;

    if exists (
      select 1
      from public.user_blocks ub
      where (ub.blocker_id = v_user_id and ub.blocked_id = v_other_user_id)
         or (ub.blocker_id = v_other_user_id and ub.blocked_id = v_user_id)
    ) then
      raise exception 'Cannot send messages because one user has blocked the other';
    end if;

    select coalesce(up.message_privacy, 'everyone')
    into v_privacy
    from public.user_preferences up
    where up.user_id = v_other_user_id;

    v_privacy := coalesce(v_privacy, 'everyone');

    if v_privacy = 'nobody' then
      raise exception 'Recipient has disabled direct messages';
    end if;
  end if;

  -- Clean connection check for 'connections' privacy
  if v_conv.type = 'direct' and v_privacy = 'connections' then
    if not exists (
      select 1
      from public.connections c
      where (
        (c.requester_id = v_user_id and c.addressee_id = v_other_user_id)
        or
        (c.requester_id = v_other_user_id and c.addressee_id = v_user_id)
      )
      and c.status = 'accepted'
    ) then
      raise exception 'Recipient accepts direct messages from connections only';
    end if;
  end if;

  if p_reply_to_id is not null then
    if not exists (
      select 1 from public.messages m
      where m.id = p_reply_to_id
        and m.conversation_id = p_conversation_id
    ) then
      raise exception 'Reply target message not found in this conversation';
    end if;
  end if;

  insert into public.messages (conversation_id, sender_id, content, reply_to_id)
  values (p_conversation_id, v_user_id, v_clean_content, p_reply_to_id)
  returning id into v_message_id;

  update public.conversation_members
  set last_read_at = now()
  where conversation_id = p_conversation_id
    and user_id = v_user_id;

  -- Process @mentions in project chats
  if v_conv.type = 'project' and p_mentioned_user_ids is not null then
    foreach v_mention_uid in array p_mentioned_user_ids
    loop
      if v_mention_uid <> v_user_id and exists (
        select 1 from public.conversation_members cm
        where cm.conversation_id = p_conversation_id
          and cm.user_id = v_mention_uid
          and cm.left_at is null
      ) then
        insert into public.message_mentions (message_id, mentioned_user_id)
        values (v_message_id, v_mention_uid)
        on conflict do nothing;

        if found then
          v_notified_ids := array_append(v_notified_ids, v_mention_uid);

          select coalesce(up.message_notifications, true)
          into v_notify
          from public.user_preferences up
          where up.user_id = v_mention_uid;

          if coalesce(v_notify, true) then
            insert into public.notifications (
              user_id, actor_id, type, title, body, entity_type, entity_id
            )
            values (
              v_mention_uid,
              v_user_id,
              'project_mention',
              'You were mentioned in project chat',
              left(v_clean_content, 120),
              'conversation',
              p_conversation_id
            );
          end if;
        end if;
      end if;
    end loop;
  end if;

  -- Notify remaining conversation participants (new_message)
  for v_member in
    select cm.user_id
    from public.conversation_members cm
    where cm.conversation_id = p_conversation_id
      and cm.user_id <> v_user_id
      and cm.left_at is null
  loop
    if not (v_member.user_id = any(v_notified_ids)) then
      select coalesce(up.message_notifications, true)
      into v_notify
      from public.user_preferences up
      where up.user_id = v_member.user_id;

      if coalesce(v_notify, true) then
        insert into public.notifications (
          user_id, actor_id, type, title, body, entity_type, entity_id
        )
        values (
          v_member.user_id,
          v_user_id,
          'new_message',
          case when v_conv.type = 'project' then 'New project chat message' else 'New direct message' end,
          left(v_clean_content, 120),
          'conversation',
          p_conversation_id
        );
      end if;
    end if;
  end loop;

  return v_message_id;
end;
$$;

create or replace function public.edit_chat_message(
  p_message_id uuid,
  p_content text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_msg public.messages%rowtype;
  v_clean text;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  v_clean := trim(coalesce(p_content, ''));
  if length(v_clean) = 0 or length(v_clean) > 4000 then
    raise exception 'Message must be between 1 and 4000 characters';
  end if;

  select * into v_msg
  from public.messages
  where id = p_message_id
  for update;

  if not found then
    raise exception 'Message not found';
  end if;

  if v_msg.sender_id <> v_user_id then
    raise exception 'You can only edit your own messages';
  end if;

  if v_msg.deleted_at is not null then
    raise exception 'Cannot edit a deleted message';
  end if;

  update public.messages
  set content = v_clean,
      edited_at = now()
  where id = p_message_id;
end;
$$;

create or replace function public.soft_delete_chat_message(
  p_message_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_msg public.messages%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_msg
  from public.messages
  where id = p_message_id
  for update;

  if not found then
    raise exception 'Message not found';
  end if;

  if v_msg.sender_id <> v_user_id then
    raise exception 'You can only delete your own messages';
  end if;

  update public.messages
  set deleted_at = coalesce(deleted_at, now()),
      content = '[Message deleted]'
  where id = p_message_id;
end;
$$;

create or replace function public.mark_conversation_read(
  p_conversation_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  update public.conversation_members
  set last_read_at = now()
  where conversation_id = p_conversation_id
    and user_id = auth.uid()
    and left_at is null;
end;
$$;

-- Restrict direct public execution
revoke all on function public.send_connection_request(uuid) from public;
revoke all on function public.respond_connection_request(uuid, text) from public;
revoke all on function public.block_user(uuid) from public;
revoke all on function public.unblock_user(uuid) from public;
revoke all on function public.get_or_create_direct_conversation(uuid) from public;
revoke all on function public.ensure_project_conversation(uuid) from public;
revoke all on function public.send_chat_message(uuid, text, uuid, uuid[]) from public;
revoke all on function public.edit_chat_message(uuid, text) from public;
revoke all on function public.soft_delete_chat_message(uuid) from public;
revoke all on function public.mark_conversation_read(uuid) from public;

grant execute on function public.send_connection_request(uuid) to authenticated;
grant execute on function public.respond_connection_request(uuid, text) to authenticated;
grant execute on function public.block_user(uuid) to authenticated;
grant execute on function public.unblock_user(uuid) to authenticated;
grant execute on function public.get_or_create_direct_conversation(uuid) to authenticated;
grant execute on function public.ensure_project_conversation(uuid) to authenticated;
grant execute on function public.send_chat_message(uuid, text, uuid, uuid[]) to authenticated;
grant execute on function public.edit_chat_message(uuid, text) to authenticated;
grant execute on function public.soft_delete_chat_message(uuid) to authenticated;
grant execute on function public.mark_conversation_read(uuid) to authenticated;

-- Enable Supabase Realtime safely for messages & notifications
do $$
begin
  alter publication supabase_realtime add table public.messages;
exception
  when duplicate_object or undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception
  when duplicate_object or undefined_object then null;
end $$;

-- =========================================================
-- END MIGRATION 009
-- =========================================================
