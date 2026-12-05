"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ExternalLink, MessageSquare, Users, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/Toast";
import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";

export default function ConnectionsManager({ currentUserId, initialRows = [] }) {
  const router = useRouter();
  const toast = useToast();
  const [rows, setRows] = useState(initialRows);
  const [activeTab, setActiveTab] = useState("accepted");
  const [busyId, setBusyId] = useState(null);
  const [messagingUserId, setMessagingUserId] = useState(null);

  const accepted = useMemo(
    () => rows.filter((r) => r.status === "accepted"),
    [rows]
  );
  const received = useMemo(
    () =>
      rows.filter(
        (r) => r.status === "pending" && r.addressee_id === currentUserId
      ),
    [rows, currentUserId]
  );
  const sent = useMemo(
    () =>
      rows.filter(
        (r) => r.status === "pending" && r.requester_id === currentUserId
      ),
    [rows, currentUserId]
  );

  async function respond(connectionId, action, nextStatus, label) {
    setBusyId(connectionId);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("respond_connection_request", {
        p_connection_id: connectionId,
        p_action: action,
      });

      if (error) throw error;

      setRows((prev) =>
        prev.map((row) =>
          row.id === connectionId ? { ...row, status: nextStatus } : row
        )
      );
      toast.success(label);
      router.refresh();
    } catch (err) {
      toast.error("Action failed", err.message || "Could not update connection.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleStartMessage(otherUserId) {
    setMessagingUserId(otherUserId);
    try {
      const supabase = createClient();
      const { data: convId, error } = await supabase.rpc(
        "get_or_create_direct_conversation",
        { p_other_user_id: otherUserId }
      );
      if (error) throw error;
      router.push(`/messages?c=${convId}`);
    } catch (err) {
      toast.error("Cannot message user", err.message || "Messaging restricted.");
    } finally {
      setMessagingUserId(null);
    }
  }

  const tabs = [
    { id: "accepted", label: `Connected (${accepted.length})` },
    { id: "received", label: `Incoming (${received.length})` },
    { id: "sent", label: `Sent (${sent.length})` },
  ];

  const currentList =
    activeTab === "received"
      ? received
      : activeTab === "sent"
      ? sent
      : accepted;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-6 border-b border-[#E8E9EF]">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative pb-3 text-sm font-medium transition-colors cursor-pointer ${
                isActive
                  ? "text-[#6B46E5] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-[#7F5AF0]"
                  : "text-[#717784] hover:text-[#191B23]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {currentList.length === 0 ? (
        <EmptyState
          icon={Users}
          title={
            activeTab === "received"
              ? "No incoming connection requests"
              : activeTab === "sent"
              ? "No pending sent requests"
              : "No connections yet"
          }
          description="Discover public profiles to connect with peers and build your collaboration network."
          action={
            <Link
              href="/discover/connections"
              className="inline-flex h-9 items-center rounded-lg bg-[#7F5AF0] px-4 text-xs font-semibold text-white hover:bg-[#6B46E5]"
            >
              Discover Connections
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {currentList.map((row) => {
            const other =
              row.requester_id === currentUserId ? row.addressee : row.requester;
            const name = other?.full_name || "CollabLab Member";
            const username = other?.username;

            return (
              <div
                key={row.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E8E9EF] bg-white p-5 shadow-2xs"
              >
                <div className="flex items-center gap-3">
                  <Avatar src={other?.avatar_url} name={name} size="md" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#191B23]">
                      {name}
                    </p>
                    {username && (
                      <p className="truncate font-mono text-xs text-[#717784]">
                        @{username}
                      </p>
                    )}
                    {other?.headline && (
                      <p className="mt-0.5 truncate text-xs text-[#717784]">
                        {other.headline}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-[#E8E9EF] pt-3">
                  {username && (
                    <Link
                      href={`/profile/${username}`}
                      className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg border border-[#E8E9EF] bg-[#F8F9FC] px-3 text-xs font-medium text-[#191B23] hover:border-[#7F5AF0]"
                    >
                      <span>Profile</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  )}

                  {activeTab === "accepted" && other?.id && (
                    <Button
                      type="button"
                      size="sm"
                      loading={messagingUserId === other.id}
                      onClick={() => handleStartMessage(other.id)}
                      className="h-8 flex-1"
                    >
                      <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Message</span>
                    </Button>
                  )}

                  {activeTab === "received" && (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        loading={busyId === row.id}
                        onClick={() =>
                          respond(row.id, "accept", "accepted", "Connection accepted")
                        }
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Accept</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busyId === row.id}
                        onClick={() =>
                          respond(row.id, "reject", "rejected", "Request rejected")
                        }
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </>
                  )}

                  {activeTab === "sent" && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      loading={busyId === row.id}
                      onClick={() =>
                        respond(row.id, "cancel", "cancelled", "Request cancelled")
                      }
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
