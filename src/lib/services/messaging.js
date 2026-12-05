/**
 * Shared queries for Direct Messaging (/messages) and Project Group Chat (/workspace/chat).
 */

export async function listUserConversations(supabase, userId) {
  const { data: myMemberships, error } = await supabase
    .from("conversation_members")
    .select(
      `
      conversation_id,
      last_read_at,
      conversations:conversation_id (
        id,
        type,
        project_id,
        created_at,
        projects:project_id (
          id,
          title,
          slug
        )
      )
    `
    )
    .eq("user_id", userId)
    .is("left_at", null);

  if (error || !myMemberships || myMemberships.length === 0) {
    return [];
  }

  const convIds = myMemberships.map((m) => m.conversation_id);

  const [membersRes, recentMessagesRes] = await Promise.all([
    supabase
      .from("conversation_members")
      .select(
        `
        conversation_id,
        user_id,
        left_at,
        profiles:user_id (
          id,
          username,
          full_name,
          avatar_url,
          headline
        )
      `
      )
      .in("conversation_id", convIds)
      .is("left_at", null),
    supabase
      .from("messages")
      .select("id, conversation_id, sender_id, content, created_at, deleted_at")
      .in("conversation_id", convIds)
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  const allMembers = membersRes.data || [];
  const allMessages = recentMessagesRes.data || [];

  const conversations = myMemberships
    .map((membership) => {
      const conv = membership.conversations;
      if (!conv) return null;

      const members = allMembers
        .filter((m) => m.conversation_id === conv.id)
        .map((m) => m.profiles)
        .filter(Boolean);

      const otherMember =
        conv.type === "direct"
          ? members.find((p) => p.id !== userId) || null
          : null;

      const convMsgs = allMessages.filter((msg) => msg.conversation_id === conv.id);
      const latestMsg = convMsgs[0] || null;

      const lastReadMs = membership.last_read_at
        ? new Date(membership.last_read_at).getTime()
        : 0;

      const unreadCount = convMsgs.filter(
        (msg) =>
          msg.sender_id !== userId &&
          new Date(msg.created_at).getTime() > lastReadMs
      ).length;

      return {
        id: conv.id,
        type: conv.type,
        project_id: conv.project_id,
        project: conv.projects || null,
        title:
          conv.type === "project"
            ? conv.projects?.title || "Project Chat"
            : otherMember?.full_name || "Direct Message",
        subtitle:
          conv.type === "project"
            ? `${members.length} members`
            : otherMember?.username
            ? `@${otherMember.username}`
            : "",
        avatarUrl: conv.type === "direct" ? otherMember?.avatar_url : null,
        otherMember,
        members,
        latestMessage: latestMsg,
        unreadCount,
        sortAt: latestMsg?.created_at || conv.created_at,
      };
    })
    .filter(Boolean)
    .sort((a, b) => new Date(b.sortAt) - new Date(a.sortAt));

  return conversations;
}

export async function getConversationMessages(supabase, conversationId) {
  const [membersRes, messagesRes] = await Promise.all([
    supabase
      .from("conversation_members")
      .select(
        `
        user_id,
        last_read_at,
        profiles:user_id (
          id,
          username,
          full_name,
          avatar_url
        )
      `
      )
      .eq("conversation_id", conversationId)
      .is("left_at", null),
    supabase
      .from("messages")
      .select(
        `
        id,
        conversation_id,
        sender_id,
        content,
        reply_to_id,
        edited_at,
        deleted_at,
        created_at,
        sender:sender_id (
          id,
          username,
          full_name,
          avatar_url
        )
      `
      )
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true })
      .limit(150),
  ]);

  return {
    members: (membersRes.data || []).map((m) => m.profiles).filter(Boolean),
    messages: messagesRes.data || [],
  };
}
