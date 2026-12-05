"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AtSign,
  Ban,
  Check,
  CheckCheck,
  FolderKanban,
  MoreHorizontal,
  Pencil,
  Reply,
  Send,
  Settings,
  Smile,
  Trash2,
  User,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/Toast";
import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";

const QUICK_EMOJIS = ["😊", "👍", "🚀", "👏", "🙌", "🔥", "💡", "✅"];

function extractMentionedUserIds(text, members) {
  if (!text || !members?.length) return [];
  const matches = new Set(
    Array.from(text.matchAll(/@([a-z0-9_]{3,24})/gi)).map((m) =>
      m[1].toLowerCase()
    )
  );
  if (matches.size === 0) return [];
  return members
    .filter((m) => m.username && matches.has(m.username.toLowerCase()))
    .map((m) => m.id);
}

function formatDayPillLabel(isoString) {
  const date = new Date(isoString);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  const formatted = date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  if (date.toDateString() === now.toDateString()) {
    return `Today, ${formatted}`;
  }
  if (date.toDateString() === yesterday.toDateString()) {
    return `Yesterday, ${formatted}`;
  }
  return formatted;
}

export default function ChatThread({
  embedded = false,
  conversationId,
  conversationType = "direct",
  title,
  subtitle,
  avatarUrl = null,
  otherUserId = null,
  otherUsername = null,
  projectSlug = null,
  currentUserId,
  members = [],
  initialMessages = [],
}) {
  const router = useRouter();
  const toast = useToast();
  const bottomRef = useRef(null);

  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [editingMsg, setEditingMsg] = useState(null);
  const [editDraft, setEditDraft] = useState("");
  const [showMentions, setShowMentions] = useState(false);
  const [showEmojis, setShowEmojis] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sending, setSending] = useState(false);

  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const messageMap = useMemo(
    () => new Map(messages.map((m) => [m.id, m])),
    [messages]
  );

  // Mark conversation and any related conversation notifications read on open
  useEffect(() => {
    if (!conversationId) return;
    let active = true;
    const supabase = createClient();

    async function markAsSeen() {
      await Promise.all([
        supabase.rpc("mark_conversation_read", {
          p_conversation_id: conversationId,
        }),
        supabase
          .from("notifications")
          .update({ is_read: true })
          .eq("user_id", currentUserId)
          .eq("entity_type", "conversation")
          .eq("entity_id", conversationId)
          .eq("is_read", false),
      ]);
      if (active) {
        router.refresh();
      }
    }

    markAsSeen();
    return () => {
      active = false;
    };
  }, [conversationId, currentUserId, router]);

  // Subscribe to Realtime message inserts/updates
  useEffect(() => {
    if (!conversationId) return;
    const supabase = createClient();

    const channel = supabase
      .channel(`conv-${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        async (payload) => {
          if (payload.eventType === "INSERT") {
            const incoming = payload.new;
            setMessages((prev) => {
              if (prev.some((m) => m.id === incoming.id)) return prev;
              return [
                ...prev,
                {
                  ...incoming,
                  sender: memberMap.get(incoming.sender_id) || null,
                },
              ];
            });
            if (incoming.sender_id !== currentUserId) {
              await Promise.all([
                supabase.rpc("mark_conversation_read", {
                  p_conversation_id: conversationId,
                }),
                supabase
                  .from("notifications")
                  .update({ is_read: true })
                  .eq("user_id", currentUserId)
                  .eq("entity_type", "conversation")
                  .eq("entity_id", conversationId)
                  .eq("is_read", false),
              ]);
              router.refresh();
            }
          } else if (payload.eventType === "UPDATE") {
            const updated = payload.new;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === updated.id
                  ? {
                      ...m,
                      ...updated,
                      sender: m.sender || memberMap.get(updated.sender_id),
                    }
                  : m
              )
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, currentUserId, memberMap, router]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function handleSend(event) {
    event.preventDefault();
    const clean = draft.trim();
    if (!clean || sending) return;

    setSending(true);
    try {
      const supabase = createClient();
      const mentionedIds =
        conversationType === "project"
          ? extractMentionedUserIds(clean, members)
          : [];

      const { data: msgId, error } = await supabase.rpc("send_chat_message", {
        p_conversation_id: conversationId,
        p_content: clean,
        p_reply_to_id: replyTo?.id || null,
        p_mentioned_user_ids: mentionedIds,
      });

      if (error) throw error;

      setMessages((prev) => {
        if (prev.some((m) => m.id === msgId)) return prev;
        return [
          ...prev,
          {
            id: msgId,
            conversation_id: conversationId,
            sender_id: currentUserId,
            content: clean,
            reply_to_id: replyTo?.id || null,
            edited_at: null,
            deleted_at: null,
            created_at: new Date().toISOString(),
            sender: memberMap.get(currentUserId) || null,
          },
        ];
      });

      setDraft("");
      setReplyTo(null);
      setShowMentions(false);
      setShowEmojis(false);
      router.refresh();
    } catch (err) {
      toast.error("Message not sent", err.message || "Messaging restricted.");
    } finally {
      setSending(false);
    }
  }

  async function handleSaveEdit(msgId) {
    const clean = editDraft.trim();
    if (!clean) return;
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("edit_chat_message", {
        p_message_id: msgId,
        p_content: clean,
      });
      if (error) throw error;

      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? { ...m, content: clean, edited_at: new Date().toISOString() }
            : m
        )
      );
      setEditingMsg(null);
      setEditDraft("");
    } catch (err) {
      toast.error("Edit failed", err.message || "Could not edit message.");
    }
  }

  async function handleDelete(msgId) {
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("soft_delete_chat_message", {
        p_message_id: msgId,
      });
      if (error) throw error;

      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? {
                ...m,
                content: "[Message deleted]",
                deleted_at: new Date().toISOString(),
              }
            : m
        )
      );
    } catch (err) {
      toast.error("Delete failed", err.message || "Could not delete message.");
    }
  }

  async function handleBlockOtherUser() {
    if (!otherUserId) return;
    setMenuOpen(false);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("block_user", {
        p_target_user_id: otherUserId,
      });
      if (error) throw error;
      toast.success("User blocked", "You will no longer receive direct messages from this user.");
      router.push("/messages");
      router.refresh();
    } catch (err) {
      toast.error("Block failed", err.message || "Could not block user.");
    }
  }

  function insertMention(username) {
    setDraft((prev) => `${prev}${prev && !prev.endsWith(" ") ? " " : ""}@${username} `);
    setShowMentions(false);
  }

  function insertEmoji(emoji) {
    setDraft((prev) => `${prev}${emoji}`);
    setShowEmojis(false);
  }

  const containerClass = embedded
    ? "flex h-full flex-col bg-white overflow-hidden"
    : "flex h-[620px] flex-col rounded-2xl border border-[#E8E9EF] bg-white shadow-2xs overflow-hidden";

  return (
    <div className={containerClass}>
      {/* Chat Header */}
      <div className="flex items-center justify-between gap-3 border-b border-[#E8E9EF] bg-white px-5 py-3.5">
        <div className="flex items-center gap-3 min-w-0">
          {conversationType === "project" ? (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E9E5FF] text-[#7F5AF0]">
              <FolderKanban className="h-5 w-5" aria-hidden="true" />
            </span>
          ) : (
            <Avatar src={avatarUrl} name={title} size="md" />
          )}

          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold text-[#191B23]">{title}</h2>
            {subtitle && (
              <p className="truncate text-xs text-[#717784]">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="relative flex items-center gap-2 shrink-0">
          {otherUsername && (
            <Link
              href={`/profile/${otherUsername}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E8E9EF] bg-white px-3 text-xs font-medium text-[#191B23] hover:bg-[#F8F9FC]"
            >
              <User className="h-3.5 w-3.5 text-[#717784]" aria-hidden="true" />
              <span className="hidden sm:inline">View Profile</span>
            </Link>
          )}

          {conversationType === "project" && projectSlug && (
            <Link
              href={`/projects/${projectSlug}/workspace`}
              className="inline-flex h-8 items-center rounded-lg border border-[#E8E9EF] bg-white px-3 text-xs font-medium text-[#191B23] hover:bg-[#F8F9FC]"
            >
              Open Workspace
            </Link>
          )}

          {conversationType === "project" && !projectSlug && (
            <span className="rounded-full bg-[#E9E5FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#6B46E5]">
              Project Group Chat
            </span>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Conversation options"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E8E9EF] bg-white text-[#717784] hover:bg-[#F8F9FC] hover:text-[#191B23] cursor-pointer"
          >
            <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-10 z-20 w-56 rounded-xl border border-[#E8E9EF] bg-white p-1.5 shadow-lg">
              <Link
                href="/settings"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#191B23] hover:bg-[#F8F9FC]"
              >
                <Settings className="h-3.5 w-3.5 text-[#717784]" aria-hidden="true" />
                <span>Message Privacy &amp; Settings</span>
              </Link>

              {conversationType === "direct" && otherUserId && (
                <button
                  type="button"
                  onClick={handleBlockOtherUser}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#DC2626] hover:bg-[#FEE2E2]/60 cursor-pointer"
                >
                  <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Block User</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 flex flex-col gap-3.5 bg-white">
        {messages.length === 0 ? (
          <div className="my-auto text-center">
            <p className="text-sm font-medium text-[#191B23]">No messages yet</p>
            <p className="mt-1 text-xs text-[#717784]">
              Start the conversation below.
              {conversationType === "project" &&
                " Use @username to mention team members."}
            </p>
          </div>
        ) : (
          messages.map((msg, index) => {
            const isMine = msg.sender_id === currentUserId;
            const sender = msg.sender || memberMap.get(msg.sender_id);
            const senderName = sender?.full_name || "Member";
            const parentMsg = msg.reply_to_id ? messageMap.get(msg.reply_to_id) : null;
            const isDeleted = Boolean(msg.deleted_at);

            const currentDayKey = new Date(msg.created_at).toDateString();
            const prevDayKey =
              index > 0 ? new Date(messages[index - 1].created_at).toDateString() : null;
            const showDateDivider = index === 0 || currentDayKey !== prevDayKey;

            return (
              <div key={msg.id} className="flex flex-col gap-3.5">
                {showDateDivider && (
                  <div className="my-1 flex justify-center">
                    <span
                      suppressHydrationWarning
                      className="rounded-full bg-[#F4F5F9] px-3.5 py-1 text-[11px] font-medium text-[#717784]"
                    >
                      {formatDayPillLabel(msg.created_at)}
                    </span>
                  </div>
                )}

                <div
                  className={`group flex items-end gap-2.5 ${
                    isMine ? "justify-end" : "justify-start"
                  }`}
                >
                  {!isMine && (
                    <Avatar
                      src={sender?.avatar_url}
                      name={senderName}
                      size="sm"
                      className="mb-0.5 shrink-0"
                    />
                  )}

                  <div
                    className={`flex max-w-[78%] sm:max-w-[70%] flex-col ${
                      isMine ? "items-end" : "items-start"
                    }`}
                  >
                    {!isMine && conversationType === "project" && (
                      <span className="mb-1 px-1 text-[11px] font-semibold text-[#717784]">
                        {senderName}
                      </span>
                    )}

                    {parentMsg && (
                      <div className="mb-1 rounded-lg border-l-2 border-[#7F5AF0] bg-[#E9E5FF]/40 px-2.5 py-1 text-[11px] text-[#717784] line-clamp-1">
                        Replying to:{" "}
                        <span className="text-[#191B23]">{parentMsg.content}</span>
                      </div>
                    )}

                    {editingMsg === msg.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={editDraft}
                          onChange={(e) => setEditDraft(e.target.value)}
                          className="h-8 rounded-lg border border-[#7F5AF0] bg-white px-2.5 text-xs text-[#191B23]"
                        />
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => handleSaveEdit(msg.id)}
                          className="h-8 px-2"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingMsg(null)}
                          className="h-8 px-2"
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ) : (
                      <div
                        className={`relative rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                          isDeleted
                            ? "border border-[#E8E9EF] bg-[#F8F9FC] italic text-[#717784]"
                            : isMine
                            ? "rounded-br-sm bg-[#EBE5FF] text-[#191B23]"
                            : "rounded-bl-sm bg-[#F4F5F9] text-[#191B23]"
                        }`}
                      >
                        <span>{msg.content}</span>
                        <span className="mt-1 flex items-center justify-end gap-1 text-[10px] text-[#717784]">
                          {msg.edited_at && !isDeleted && <span>(edited)</span>}
                          <span suppressHydrationWarning>
                            {new Date(msg.created_at).toLocaleTimeString([], {
                              hour: "numeric",
                              minute: "2-digit",
                            })}
                          </span>
                          {isMine && !isDeleted && (
                            <CheckCheck
                              className="h-3.5 w-3.5 text-[#7F5AF0]"
                              aria-hidden="true"
                            />
                          )}
                        </span>
                      </div>
                    )}

                    {!isDeleted && editingMsg !== msg.id && (
                      <div className="mt-1 flex items-center gap-2 opacity-0 transition-opacity group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => setReplyTo(msg)}
                          className="inline-flex items-center gap-1 text-[10px] font-medium text-[#717784] hover:text-[#191B23] cursor-pointer"
                        >
                          <Reply className="h-3 w-3" />
                          Reply
                        </button>

                        {isMine && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMsg(msg.id);
                                setEditDraft(msg.content);
                              }}
                              className="inline-flex items-center gap-1 text-[10px] font-medium text-[#717784] hover:text-[#191B23] cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(msg.id)}
                              className="inline-flex items-center gap-1 text-[10px] font-medium text-[#DC2626] hover:underline cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Bottom Composer */}
      <div className="border-t border-[#E8E9EF] bg-white px-5 py-3.5">
        {replyTo && (
          <div className="mb-2 flex items-center justify-between rounded-lg bg-[#F8F9FC] px-3 py-1.5 text-xs text-[#717784]">
            <span className="truncate">
              Replying to: <strong className="text-[#191B23]">{replyTo.content}</strong>
            </span>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              className="ml-2 text-[#717784] hover:text-[#191B23] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {showMentions && conversationType === "project" && (
          <div className="mb-2 flex flex-wrap gap-1.5 rounded-lg border border-[#E8E9EF] bg-[#F8F9FC] p-2">
            {members
              .filter((m) => m.id !== currentUserId && m.username)
              .map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => insertMention(m.username)}
                  className="rounded-md bg-white border border-[#E8E9EF] px-2 py-1 text-xs font-medium text-[#6B46E5] hover:border-[#7F5AF0] cursor-pointer"
                >
                  @{m.username} ({m.full_name})
                </button>
              ))}
          </div>
        )}

        {showEmojis && (
          <div className="mb-2 flex flex-wrap gap-1.5 rounded-xl border border-[#E8E9EF] bg-[#F8F9FC] p-2">
            {QUICK_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => insertEmoji(emoji)}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-base hover:bg-[#E9E5FF] cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSend} className="flex items-center gap-2.5">
          <div className="flex h-11 flex-1 items-center gap-2 rounded-xl border border-[#E8E9EF] bg-white px-3.5 focus-within:border-[#7F5AF0]">
            {conversationType === "project" && (
              <button
                type="button"
                onClick={() => {
                  setShowMentions((prev) => !prev);
                  setShowEmojis(false);
                }}
                aria-label="Mention a project member"
                className="text-[#717784] hover:text-[#7F5AF0] cursor-pointer"
              >
                <AtSign className="h-4 w-4" aria-hidden="true" />
              </button>
            )}

            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={
                conversationType === "project"
                  ? "Type a message (@username to mention)..."
                  : "Type a message..."
              }
              className="flex-1 bg-transparent text-sm text-[#191B23] placeholder:text-[#717784] focus:outline-none"
            />

            <button
              type="button"
              onClick={() => {
                setShowEmojis((prev) => !prev);
                setShowMentions(false);
              }}
              aria-label="Insert emoji"
              className="text-[#717784] hover:text-[#7F5AF0] cursor-pointer"
            >
              <Smile className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <button
            type="submit"
            disabled={sending || !draft.trim()}
            aria-label="Send message"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#7F5AF0] text-white transition-colors hover:bg-[#6B46E5] disabled:opacity-50 cursor-pointer"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
}
