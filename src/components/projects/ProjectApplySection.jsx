"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock, Send, ShieldCheck, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/Toast";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import ApplyModal from "@/components/projects/ApplyModal";

export default function ProjectApplySection({
  project,
  roles = [],
  userId = null,
  isOwner = false,
  isMember = false,
  pendingRequest = null,
  pendingOwnerCount = 0,
}) {
  const router = useRouter();
  const toast = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [withdrawing, setWithdrawing] = useState(false);

  const canAcceptStatus =
    project.visibility === "public" &&
    (project.status === "open" || project.status === "in_progress");

  const openRoles = roles.filter((r) => r.is_open && r.available > 0);

  function openApplyForRole(roleId = "") {
    setSelectedRoleId(roleId || openRoles[0]?.id || "");
    setModalOpen(true);
  }

  async function handleWithdraw() {
    if (!pendingRequest?.id) return;
    setWithdrawing(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("withdraw_join_request", {
        p_request_id: pendingRequest.id,
      });

      if (error) throw error;

      toast.info("Application withdrawn", "You can apply again later if spots remain.");
      router.refresh();
    } catch (err) {
      toast.error("Could not withdraw", err.message || "Please try again.");
    } finally {
      setWithdrawing(false);
    }
  }

  return (
    <>
      <div className="flex items-center justify-between border-b border-[#E8E9EF] pb-3 gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#191B23]">
            Project Roles &amp; Openings
          </h2>
          <p className="text-xs text-[#717784]">
            {openRoles.length} open {openRoles.length === 1 ? "role" : "roles"} accepting
            applications
          </p>
        </div>

        {isOwner ? (
          <Link
            href={`/projects/${project.slug}/workspace/applications`}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#7F5AF0] px-3.5 text-xs font-semibold text-white hover:bg-[#6B46E5]"
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Review Applications</span>
            {pendingOwnerCount > 0 && (
              <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px]">
                {pendingOwnerCount}
              </span>
            )}
          </Link>
        ) : isMember ? (
          <Badge variant="success">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Active Member
          </Badge>
        ) : !userId && openRoles.length > 0 && canAcceptStatus ? (
          <Link
            href={`/login?next=/projects/${project.slug}`}
            className="inline-flex h-9 items-center rounded-lg bg-[#7F5AF0] px-3.5 text-xs font-semibold text-white hover:bg-[#6B46E5]"
          >
            Sign In to Apply
          </Link>
        ) : userId && !pendingRequest && openRoles.length > 0 && canAcceptStatus ? (
          <Button type="button" size="sm" onClick={() => openApplyForRole("")}>
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Request to Join</span>
          </Button>
        ) : null}
      </div>

      {/* Pending application banner for current user */}
      {pendingRequest && !isMember && !isOwner && (
        <div className="mt-4 flex flex-col gap-3 rounded-xl border border-[#7F5AF0]/30 bg-[#E9E5FF]/50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#7F5AF0]" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-[#191B23]">
                Application Pending
              </p>
              <p className="text-xs text-[#717784]">
                You applied for{" "}
                <strong className="text-[#191B23]">
                  {pendingRequest.roleTitle || "a project role"}
                </strong>{" "}
                on {new Date(pendingRequest.created_at).toLocaleDateString()}.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={withdrawing}
            onClick={handleWithdraw}
          >
            Withdraw Request
          </Button>
        </div>
      )}

      {/* Role List */}
      {roles.length === 0 ? (
        <p className="mt-4 text-sm text-[#717784]">
          No roles have been defined for this project yet.
        </p>
      ) : (
        <div className="mt-4 flex flex-col gap-4">
          {roles.map((role) => {
            const isAccepting = role.is_open && role.available > 0 && canAcceptStatus;
            const canApplyRole =
              Boolean(userId) &&
              !isOwner &&
              !isMember &&
              !pendingRequest &&
              isAccepting;

            return (
              <div
                key={role.id}
                className="rounded-xl border border-[#E8E9EF] bg-[#F8F9FC] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#191B23]">{role.title}</h3>
                  <div className="flex items-center gap-2">
                    <Badge variant={isAccepting ? "success" : "neutral"}>
                      {isAccepting
                        ? `${role.available} of ${role.openings} open`
                        : role.available <= 0
                        ? "Filled"
                        : "Closed"}
                    </Badge>

                    {canApplyRole && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => openApplyForRole(role.id)}
                      >
                        Apply
                      </Button>
                    )}
                  </div>
                </div>

                {role.description && (
                  <p className="mt-2 text-xs leading-relaxed text-[#717784]">
                    {role.description}
                  </p>
                )}

                {(role.requiredSkills.length > 0 ||
                  role.preferredSkills.length > 0) && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {role.requiredSkills.map((sk) => (
                      <Badge key={`req-${sk.id}`} variant="primary">
                        {sk.name} · Required
                      </Badge>
                    ))}
                    {role.preferredSkills.map((sk) => (
                      <Badge key={`pref-${sk.id}`} variant="neutral">
                        {sk.name} · Preferred
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {userId && openRoles.length > 0 && modalOpen && (
        <ApplyModal
          key={selectedRoleId || openRoles[0]?.id || "apply"}
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          project={project}
          openRoles={openRoles}
          initialRoleId={selectedRoleId}
          userId={userId}
        />
      )}
    </>
  );
}
