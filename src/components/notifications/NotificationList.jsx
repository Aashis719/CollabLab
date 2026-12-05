"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronRight,
  FolderKanban,
  LayoutGrid,
  MessageCircle,
  Trash2,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/Toast";
import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";

const FILTERS = [
  { id: "all", label: "All", icon: LayoutGrid },
  { id: "projects", label: "Projects", icon: FolderKanban },
  { id: "connections", label: "Connections", icon: Users },
  { id: "tasks", label: "Tasks", icon: CheckCircle2 },
  { id: "mentions", label: "Mentions", icon: MessageCircle },
];

function matchesFilter(item, filterId) {
  if (filterId === "all") return true;
  if (filterId === "projects") {
    return item.entity_type === "project" || item.entity_type === "join_request";
  }
  if (filterId === "connections") return item.entity_type === "connection";
  if (filterId === "tasks") return item.entity_type === "task";
  if (filterId === "mentions") return item.entity_type === "conversation";
  return true;
}

function formatGroupDate(isoString) {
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
    return `Today • ${formatted}`;
  }
  if (date.toDateString() === yesterday.toDateString()) {
    return `Yesterday • ${formatted}`;
  }
  return formatted;
}

function formatRelativeTime(isoString) {
  const diffMs = Date.now() - new Date(isoString).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "1 day ago";
  if (days < 7) return `${days} days ago`;
  return new Date(isoString).toLocaleDateString([], {
    month: "short",
    day: "numeric",
  });
}

function formatNotificationContent(item) {
  const actorName = item.actor?.full_name || "Someone";
  const projectName = item.projectTitle;

  if (item.type === "connection_request") {
    return {
      title: "Connection Request",
      body: `${actorName} sent you a connection request.`,
    };
  }

  if (item.type === "connection_accepted") {
    return {
      title: "Connection Accepted",
      body: `${actorName} accepted your connection request.`,
    };
  }

  if (item.type === "project_mention") {
    return {
      title: "Mentioned in Chat",
      body: projectName
        ? `${actorName} mentioned you in ${projectName} chat.`
        : `${actorName} mentioned you in project chat.`,
    };
  }

  let body = item.body || "";
  if (
    projectName &&
    body &&
    !body.toLowerCase().includes(projectName.toLowerCase())
  ) {
    const trimmed = body.endsWith(".") ? body.slice(0, -1) : body;
    body = `${trimmed} in ${projectName}.`;
  } else if (projectName && !body) {
    body = `Update in ${projectName}.`;
  }

  return {
    title: item.title,
    body,
  };
}

function NotificationLeadingIcon({ item }) {
  if (item.entity_type === "connection" && item.actor) {
    return (
      <Avatar
        src={item.actor.avatar_url}
        name={item.actor.full_name || "Member"}
        size="sm"
        className="h-10 w-10 shrink-0"
      />
    );
  }

  if (item.entity_type === "conversation") {
    return (
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E9E5FF] text-[#7F5AF0]">
        <MessageCircle className="h-5 w-5" aria-hidden="true" />
      </span>
    );
  }

  if (item.entity_type === "task") {
    return (
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#7F5AF0] text-white">
        <Check className="h-5 w-5" aria-hidden="true" />
      </span>
    );
  }

  if (item.entity_type === "join_request" || item.entity_type === "project") {
    const isAccepted =
      item.type === "join_request_accepted" || item.type === "task_approved";
    return (
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
          isAccepted
            ? "bg-[#DCFCE7] text-[#16A34A]"
            : "bg-[#E9E5FF] text-[#7F5AF0]"
        }`}
      >
        {isAccepted ? (
          <Check className="h-5 w-5" aria-hidden="true" />
        ) : (
          <FolderKanban className="h-5 w-5" aria-hidden="true" />
        )}
      </span>
    );
  }

  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F4F5F9] text-[#717784]">
      <Bell className="h-5 w-5" aria-hidden="true" />
    </span>
  );
}

export default function NotificationList({ userId, initialItems = [] }) {
  const router = useRouter();
  const toast = useToast();
  const [items, setItems] = useState(initialItems);
  const [activeFilter, setActiveFilter] = useState("all");
  const [markingAll, setMarkingAll] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const unreadCount = useMemo(
    () => items.filter((n) => !n.is_read).length,
    [items]
  );

  const filteredItems = useMemo(
    () => items.filter((item) => matchesFilter(item, activeFilter)),
    [items, activeFilter]
  );

  const groupedItems = useMemo(() => {
    const groups = [];
    let currentKey = null;
    for (const item of filteredItems) {
      const dayKey = new Date(item.created_at).toDateString();
      if (dayKey !== currentKey) {
        currentKey = dayKey;
        groups.push({
          dayKey,
          label: formatGroupDate(item.created_at),
          items: [item],
        });
      } else {
        groups[groups.length - 1].items.push(item);
      }
    }
    return groups;
  }, [filteredItems]);

  async function markOneRead(id) {
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    );
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("id", id);

      if (error) throw error;
      router.refresh();
    } catch {
      // Non-blocking UI sync
    }
  }

  async function markAllRead() {
    if (unreadCount === 0) return;
    setMarkingAll(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("user_id", userId)
        .eq("is_read", false);

      if (error) throw error;

      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      toast.success("All caught up", "All notifications marked as read.");
      router.refresh();
    } catch (err) {
      toast.error("Could not update", err.message || "Please try again.");
    } finally {
      setMarkingAll(false);
    }
  }

  async function handleDelete(event, id) {
    event.stopPropagation();
    setDeletingId(id);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("notifications")
        .delete()
        .eq("id", id)
        .eq("user_id", userId);

      if (error) throw error;

      setItems((prev) => prev.filter((n) => n.id !== id));
      router.refresh();
    } catch (err) {
      toast.error("Delete failed", err.message || "Could not delete notification.");
    } finally {
      setDeletingId(null);
    }
  }

  function handleRowClick(item) {
    if (!item.is_read) {
      markOneRead(item.id);
    }
    if (item.resolvedHref) {
      router.push(item.resolvedHref);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Filter Pills & Mark All Read */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {FILTERS.map((filter) => {
            const Icon = filter.icon;
            const isActive = activeFilter === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => setActiveFilter(filter.id)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? "bg-[#7F5AF0] text-white shadow-2xs"
                    : "border border-[#E8E9EF] bg-white text-[#717784] hover:text-[#191B23]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {filter.label}
                  {filter.id === "all" ? ` (${items.length})` : ""}
                </span>
              </button>
            );
          })}
        </div>

        {unreadCount > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={markingAll}
            onClick={markAllRead}
            className="h-9 rounded-xl"
          >
            <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Mark All as Read</span>
          </Button>
        )}
      </div>

      {/* Empty State */}
      {filteredItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E8E9EF] bg-white px-6 py-14 text-center shadow-2xs">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#E9E5FF] text-[#7F5AF0]">
            <Bell className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-base font-bold text-[#191B23]">
            No notifications
          </h2>
          <p className="mt-1 text-sm text-[#717784]">You&apos;re all caught up!</p>
          <Link
            href="/projects"
            className="mt-5 inline-flex h-9 items-center rounded-xl border border-[#E8E9EF] bg-white px-4 text-xs font-semibold text-[#191B23] hover:border-[#7F5AF0]"
          >
            Back to Projects
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {groupedItems.map((group) => (
            <div key={group.dayKey} className="flex flex-col gap-2">
              <div className="flex items-center gap-2 px-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[#7F5AF0]" />
                <span
                  suppressHydrationWarning
                  className="text-xs font-semibold text-[#717784]"
                >
                  {group.label}
                </span>
              </div>

              <div className="overflow-hidden rounded-2xl border border-[#E8E9EF] bg-white divide-y divide-[#E8E9EF] shadow-2xs">
                {group.items.map((item) => {
                  const { title, body } = formatNotificationContent(item);
                  const isClickable = Boolean(item.resolvedHref);

                  return (
                    <div
                      key={item.id}
                      role={isClickable ? "button" : undefined}
                      tabIndex={isClickable ? 0 : undefined}
                      onClick={() => handleRowClick(item)}
                      onKeyDown={(e) => {
                        if (isClickable && (e.key === "Enter" || e.key === " ")) {
                          e.preventDefault();
                          handleRowClick(item);
                        }
                      }}
                      className={`group flex items-center justify-between gap-4 px-5 py-4 transition-colors ${
                        item.is_read
                          ? "bg-white hover:bg-[#F8F9FC]"
                          : "bg-[#F3EFFE]/65 hover:bg-[#EBE5FF]/70"
                      } ${isClickable ? "cursor-pointer" : ""}`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <NotificationLeadingIcon item={item} />

                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#191B23]">
                            {title}
                          </p>
                          {body && (
                            <p className="mt-0.5 line-clamp-2 text-xs text-[#717784]">
                              {body}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <span
                          suppressHydrationWarning
                          className="hidden sm:inline text-xs text-[#717784]"
                        >
                          {formatRelativeTime(item.created_at)}
                        </span>

                        {!item.is_read && (
                          <span
                            className="h-2 w-2 rounded-full bg-[#7F5AF0]"
                            aria-label="Unread"
                          />
                        )}

                        <button
                          type="button"
                          disabled={deletingId === item.id}
                          onClick={(e) => handleDelete(e, item.id)}
                          aria-label="Delete notification"
                          title="Delete notification"
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-[#717784] transition-colors hover:bg-[#FEE2E2] hover:text-[#DC2626] disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>

                        {isClickable && (
                          <ChevronRight
                            className="h-4 w-4 text-[#717784] transition-transform group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
