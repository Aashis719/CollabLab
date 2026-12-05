"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FolderKanban, MessageSquare, Search, SquarePen, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/Toast";
import Avatar from "@/components/ui/Avatar";
import EmptyState from "@/components/ui/EmptyState";
import ChatThread from "@/components/chat/ChatThread";

function formatListTime(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  const now = new Date();
  const todayKey = now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  if (date.toDateString() === todayKey) {
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  if (date.toDateString() === yesterday.toDateString()) {
    return "Yesterday";
  }
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

export default function MessagesInbox({
  conversations = [],
  activeConversation = null,
  activeThreadData = null,
  acceptedConnections = [],
  currentUserId,
}) {
  const router = useRouter();
  const toast = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [composeOpen, setComposeOpen] = useState(false);
  const [startingUserId, setStartingUserId] = useState(null);
  const [liveState, setLiveState] = useState({ base: conversations, updates: {} });

  if (liveState.base !== conversations) {
    setLiveState({ base: conversations, updates: {} });
  }

  useEffect(() => {
    if (!currentUserId) return;
    const supabase = createClient();

    const channel = supabase
      .channel(`inbox-${currentUserId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
        },
        (payload) => {
          const incoming = payload.new;
          if (!incoming) return;

          setLiveState((prev) => {
            const existing = prev.updates[incoming.conversation_id];
            const isFromOther = incoming.sender_id !== currentUserId;
            const isActive = activeConversation?.id === incoming.conversation_id;

            return {
              ...prev,
              updates: {
                ...prev.updates,
                [incoming.conversation_id]: {
                  latestMessage: incoming,
                  sortAt: incoming.created_at,
                  extraUnread:
                    (existing?.extraUnread || 0) +
                    (isFromOther && !isActive ? 1 : 0),
                },
              },
            };
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUserId, activeConversation?.id]);

  const mergedConversations = useMemo(() => {
    const updated = conversations.map((conv) => {
      const patch = liveState.updates[conv.id];
      if (!patch) return conv;
      return {
        ...conv,
        latestMessage: patch.latestMessage,
        sortAt: patch.sortAt,
        unreadCount: (conv.unreadCount || 0) + (patch.extraUnread || 0),
      };
    });
    return updated.sort((a, b) => new Date(b.sortAt) - new Date(a.sortAt));
  }, [conversations, liveState.updates]);

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return mergedConversations;
    return mergedConversations.filter((conv) => {
      const title = (conv.title || "").toLowerCase();
      const subtitle = (conv.subtitle || "").toLowerCase();
      const preview = (conv.latestMessage?.content || "").toLowerCase();
      return title.includes(q) || subtitle.includes(q) || preview.includes(q);
    });
  }, [mergedConversations, searchQuery]);

  async function handleStartDirectChat(targetUserId) {
    setStartingUserId(targetUserId);
    try {
      const supabase = createClient();
      const { data: conversationId, error } = await supabase.rpc(
        "get_or_create_direct_conversation",
        { p_other_user_id: targetUserId }
      );
      if (error) throw error;
      setComposeOpen(false);
      router.push(`/messages?c=${conversationId}`);
      router.refresh();
    } catch (err) {
      toast.error(
        "Cannot start conversation",
        err.message || "Direct messages are restricted by privacy settings."
      );
    } finally {
      setStartingUserId(null);
    }
  }

  if (conversations.length === 0 && !composeOpen) {
    return (
      <EmptyState
        icon={MessageSquare}
        title="No conversations yet"
        description="Start a direct conversation from a member's profile or Connections, or open a project workspace chat."
        action={
          <div className="flex flex-wrap justify-center gap-2">
            {acceptedConnections.length > 0 && (
              <button
                type="button"
                onClick={() => setComposeOpen(true)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#7F5AF0] px-4 text-sm font-medium text-white hover:bg-[#6B46E5] cursor-pointer"
              >
                <SquarePen className="h-4 w-4" aria-hidden="true" />
                New Message
              </button>
            )}
            <Link
              href="/connections"
              className="inline-flex h-10 items-center rounded-xl border border-[#E8E9EF] bg-white px-4 text-sm font-medium text-[#191B23] hover:bg-[#F8F9FC]"
            >
              View Connections
            </Link>
            <Link
              href="/discover/connections"
              className="inline-flex h-10 items-center rounded-xl border border-[#E8E9EF] bg-white px-4 text-sm font-medium text-[#191B23] hover:bg-[#F8F9FC]"
            >
              Discover Members
            </Link>
          </div>
        }
      />
    );
  }

  return (
    <div className="flex flex-col lg:flex-row rounded-2xl border border-[#E8E9EF] bg-white shadow-xs overflow-hidden lg:h-[calc(100vh-8.5rem)] lg:min-h-[600px]">
      {/* Left Conversation Sidebar */}
      <aside className="flex w-full shrink-0 flex-col border-b border-[#E8E9EF] bg-white lg:w-[340px] lg:border-b-0 lg:border-r">
        {/* Top Header + Compose Button */}
        <div className="flex items-center justify-between px-5 pt-5 pb-3">
          <h1 className="text-xl font-bold tracking-tight text-[#191B23]">Messages</h1>
          <button
            type="button"
            onClick={() => setComposeOpen((prev) => !prev)}
            aria-label="Start new direct message"
            title="New direct message"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#7F5AF0] text-white shadow-2xs transition-colors hover:bg-[#6B46E5] cursor-pointer"
          >
            {composeOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <SquarePen className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Compose Picker (Accepted Connections) */}
        {composeOpen && (
          <div className="mx-4 mb-3 rounded-xl border border-[#E8E9EF] bg-[#F8F9FC] p-3">
            <p className="mb-2 text-xs font-semibold text-[#191B23]">
              Start conversation with a connection
            </p>
            {acceptedConnections.length > 0 ? (
              <div className="max-h-44 overflow-y-auto flex flex-col gap-1">
                {acceptedConnections.map((person) => (
                  <button
                    key={person.id}
                    type="button"
                    disabled={startingUserId === person.id}
                    onClick={() => handleStartDirectChat(person.id)}
                    className="flex items-center gap-2.5 rounded-lg bg-white px-2.5 py-2 text-left transition-colors hover:bg-[#E9E5FF]/50 disabled:opacity-60 cursor-pointer"
                  >
                    <Avatar src={person.avatar_url} name={person.full_name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-[#191B23]">
                        {person.full_name}
                      </p>
                      <p className="truncate text-[11px] text-[#717784]">
                        @{person.username}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="text-xs text-[#717784]">
                No accepted connections yet.{" "}
                <Link
                  href="/discover/connections"
                  className="font-semibold text-[#7F5AF0] hover:underline"
                >
                  Find members
                </Link>
              </div>
            )}
          </div>
        )}

        {/* Search Conversations */}
        <div className="px-4 pb-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#717784]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search conversations..."
              aria-label="Search conversations"
              className="h-9 w-full rounded-xl border border-[#E8E9EF] bg-[#F8F9FC] pl-9 pr-3 text-xs text-[#191B23] placeholder:text-[#717784] focus:border-[#7F5AF0] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Conversation List */}
        <div className="flex-1 overflow-y-auto max-h-72 lg:max-h-none divide-y divide-[#F4F5F9]">
          {filteredConversations.length === 0 ? (
            <p className="px-5 py-8 text-center text-xs text-[#717784]">
              No matching conversations found.
            </p>
          ) : (
            filteredConversations.map((conv) => {
              const isSelected = activeConversation?.id === conv.id;
              const previewText =
                conv.latestMessage?.deleted_at
                  ? "Message deleted"
                  : conv.latestMessage?.content || "No messages yet";
              const timeLabel = formatListTime(conv.sortAt);

              return (
                <Link
                  key={conv.id}
                  href={`/messages?c=${conv.id}`}
                  className={`flex items-start justify-between gap-3 px-4 py-3.5 transition-colors ${
                    isSelected
                      ? "bg-[#F3EFFE]"
                      : "hover:bg-[#F8F9FC]"
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {conv.type === "project" ? (
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#E9E5FF] text-[#7F5AF0]">
                        <FolderKanban className="h-5 w-5" aria-hidden="true" />
                      </span>
                    ) : (
                      <Avatar src={conv.avatarUrl} name={conv.title} size="md" />
                    )}

                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#191B23]">
                        {conv.title}
                      </p>
                      {conv.subtitle && (
                        <p className="truncate text-xs text-[#717784]">
                          {conv.subtitle}
                        </p>
                      )}
                      <p className="mt-0.5 truncate text-xs text-[#717784]">
                        {previewText}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1.5 pt-0.5">
                    <span
                      suppressHydrationWarning
                      className={`text-[11px] font-medium ${
                        !isSelected && conv.unreadCount > 0
                          ? "text-[#7F5AF0]"
                          : "text-[#717784]"
                      }`}
                    >
                      {timeLabel}
                    </span>

                    {!isSelected && conv.unreadCount > 0 && (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#7F5AF0] px-1.5 text-[10px] font-bold text-white">
                        {conv.unreadCount}
                      </span>
                    )}
                  </div>
                </Link>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Active Conversation Thread */}
      <div className="flex min-w-0 flex-1 flex-col bg-white min-h-[460px] lg:min-h-0">
        {activeConversation && activeThreadData ? (
          <ChatThread
            key={activeConversation.id}
            embedded
            conversationId={activeConversation.id}
            conversationType={activeConversation.type}
            title={activeConversation.title}
            subtitle={activeConversation.subtitle}
            avatarUrl={activeConversation.avatarUrl}
            otherUserId={activeConversation.otherMember?.id || null}
            otherUsername={activeConversation.otherMember?.username || null}
            projectSlug={activeConversation.project?.slug || null}
            currentUserId={currentUserId}
            members={activeThreadData.members}
            initialMessages={activeThreadData.messages}
          />
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F4F5F9] text-[#7F5AF0]">
              <MessageSquare className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-[#191B23]">
              Start a conversation
            </h2>
            <p className="mt-1 max-w-xs text-sm text-[#717784]">
              Select a conversation from the left or start a new direct message.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
