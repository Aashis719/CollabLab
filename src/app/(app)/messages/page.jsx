import { redirect } from "next/navigation";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import {
  getConversationMessages,
  listUserConversations,
} from "@/lib/services/messaging";
import MessagesInbox from "@/components/chat/MessagesInbox";

export const metadata = {
  title: "Messages",
};

export default async function MessagesPage({ searchParams }) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/messages");
  }

  const params = await searchParams;
  const requestedConvId = typeof params?.c === "string" ? params.c : "";

  const supabase = await createClient();
  const [conversations, connectionsRes] = await Promise.all([
    listUserConversations(supabase, user.id),
    supabase
      .from("connections")
      .select(
        `
        id,
        requester_id,
        addressee_id,
        requester:requester_id (
          id,
          username,
          full_name,
          avatar_url,
          headline
        ),
        addressee:addressee_id (
          id,
          username,
          full_name,
          avatar_url,
          headline
        )
      `
      )
      .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`)
      .eq("status", "accepted"),
  ]);

  const acceptedConnections = (connectionsRes.data || [])
    .map((row) =>
      row.requester_id === user.id ? row.addressee : row.requester
    )
    .filter(Boolean);

  const activeConversation = requestedConvId
    ? conversations.find((c) => c.id === requestedConvId) || null
    : null;

  const activeThreadData = activeConversation
    ? await getConversationMessages(supabase, activeConversation.id)
    : null;

  return (
    <MessagesInbox
      conversations={conversations}
      activeConversation={activeConversation}
      activeThreadData={activeThreadData}
      acceptedConnections={acceptedConnections}
      currentUserId={user.id}
    />
  );
}
