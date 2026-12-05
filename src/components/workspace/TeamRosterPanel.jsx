"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, UserMinus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/Toast";
import Avatar from "@/components/ui/Avatar";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";

export default function TeamRosterPanel({
  projectId,
  projectSlug,
  members = [],
  totalCapacity = 0,
  isOwner = false,
  currentUserId,
}) {
  const router = useRouter();
  const toast = useToast();
  const [busyUserId, setBusyUserId] = useState(null);
  const [leaving, setLeaving] = useState(false);

  async function handleRemoveMember(member) {
    setBusyUserId(member.user_id);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("remove_project_member", {
        p_project_id: projectId,
        p_user_id: member.user_id,
      });

      if (error) throw error;

      toast.info(
        "Member removed",
        `${member.profile?.full_name || "Member"} was removed and their role opening is updated.`
      );
      router.refresh();
    } catch (err) {
      toast.error("Could not remove member", err.message || "Please try again.");
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleLeaveProject() {
    setLeaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("leave_project", {
        p_project_id: projectId,
      });

      if (error) throw error;

      toast.info("Left project", "You have left this project workspace.");
      router.push("/projects");
      router.refresh();
    } catch (err) {
      toast.error("Could not leave project", err.message || "Please try again.");
    } finally {
      setLeaving(false);
    }
  }

  return (
    <Card className="rounded-2xl">
      <div className="flex items-center justify-between border-b border-[#E8E9EF] pb-3">
        <h2 className="text-sm font-bold text-[#191B23]">
          Team ({members.length}
          {totalCapacity > 0 ? ` / ${totalCapacity + 1}` : ""})
        </h2>
        {isOwner && (
          <Link
            href={`/projects/${projectSlug}/workspace/applications`}
            className="text-xs font-semibold text-[#7F5AF0] hover:underline"
          >
            Manage Team →
          </Link>
        )}
      </div>

      <div className="mt-3.5 flex flex-col gap-3">
        {members.map((member) => {
          const profile = member.profile;
          const name = profile?.full_name || "Member";
          const isSelf = member.user_id === currentUserId;
          const canRemove = isOwner && member.membership_type !== "owner";

          return (
            <div
              key={member.id}
              className="flex items-center justify-between gap-2.5"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar src={profile?.avatar_url} name={name} size="sm" />
                <div className="min-w-0">
                  {profile?.username ? (
                    <Link
                      href={`/profile/${profile.username}`}
                      className="block truncate text-xs font-semibold text-[#191B23] hover:text-[#7F5AF0]"
                    >
                      {name}
                    </Link>
                  ) : (
                    <p className="truncate text-xs font-semibold text-[#191B23]">
                      {name}
                    </p>
                  )}
                  <p className="truncate text-[11px] text-[#717784]">
                    {profile?.username ? `@${profile.username}` : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <Badge
                  variant={member.membership_type === "owner" ? "primary" : "neutral"}
                >
                  {member.roleTitle}
                </Badge>

                {canRemove && (
                  <button
                    type="button"
                    disabled={busyUserId === member.user_id}
                    onClick={() => handleRemoveMember(member)}
                    title="Remove member from project"
                    aria-label={`Remove ${name}`}
                    className="rounded-md p-1 text-[#717784] hover:bg-[#FEE2E2] hover:text-[#DC2626] cursor-pointer disabled:opacity-50"
                  >
                    <UserMinus className="h-3.5 w-3.5" />
                  </button>
                )}

                {isSelf && member.membership_type !== "owner" && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    loading={leaving}
                    onClick={handleLeaveProject}
                    title="Leave project"
                    className="h-7 px-2 text-[11px] text-[#DC2626]"
                  >
                    <LogOut className="h-3 w-3" aria-hidden="true" />
                    <span>Leave</span>
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
