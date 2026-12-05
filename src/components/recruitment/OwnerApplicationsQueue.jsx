"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ExternalLink, FileText, Users, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/Toast";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Avatar from "@/components/ui/Avatar";
import EmptyState from "@/components/ui/EmptyState";

const STATUS_BADGE = {
  pending: { label: "Pending", variant: "warning" },
  approved: { label: "Approved", variant: "success" },
  rejected: { label: "Rejected", variant: "danger" },
  withdrawn: { label: "Withdrawn", variant: "neutral" },
};

const TABS = [
  { id: "pending", label: "Pending" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Rejected" },
  { id: "withdrawn", label: "Withdrawn" },
  { id: "all", label: "All" },
];

export default function OwnerApplicationsQueue({
  project,
  initialRoles = [],
  initialRequests = [],
}) {
  const router = useRouter();
  const toast = useToast();

  const [requests, setRequests] = useState(initialRequests);
  const [roles, setRoles] = useState(initialRoles);
  const [activeTab, setActiveTab] = useState("pending");
  const [busyId, setBusyId] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);

  const roleMap = useMemo(
    () => new Map(roles.map((r) => [r.id, r])),
    [roles]
  );

  const filtered = useMemo(() => {
    if (activeTab === "all") return requests;
    return requests.filter((r) => r.status === activeTab);
  }, [requests, activeTab]);

  async function handleApprove(req) {
    setBusyId(req.id);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("approve_join_request", {
        p_request_id: req.id,
      });

      if (error) throw error;

      setRequests((prev) =>
        prev.map((r) =>
          r.id === req.id
            ? { ...r, status: "approved", reviewed_at: new Date().toISOString() }
            : r
        )
      );
      setRoles((prev) =>
        prev.map((role) =>
          role.id === req.project_role_id
            ? {
                ...role,
                filled: (role.filled || 0) + 1,
                available: Math.max((role.available || 0) - 1, 0),
              }
            : role
        )
      );

      toast.success(
        "Applicant approved",
        `${req.applicant?.full_name || "Applicant"} is now an active project member.`
      );
      router.refresh();
    } catch (err) {
      toast.error("Approval failed", err.message || "Could not approve application.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(req) {
    setBusyId(req.id);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("reject_join_request", {
        p_request_id: req.id,
      });

      if (error) throw error;

      setRequests((prev) =>
        prev.map((r) =>
          r.id === req.id
            ? { ...r, status: "rejected", reviewed_at: new Date().toISOString() }
            : r
        )
      );

      toast.info(
        "Application rejected",
        "No rejection notification was sent to the applicant."
      );
      router.refresh();
    } catch (err) {
      toast.error("Rejection failed", err.message || "Could not reject application.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleViewCv(req) {
    if (!req.resume_path) return;
    setDownloadingId(req.id);
    try {
      const res = await fetch("/api/resumes/signed-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumePath: req.resume_path }),
      });

      const payload = await res.json();
      if (!res.ok || !payload.signedUrl) {
        throw new Error(payload.error || "Could not generate CV link");
      }

      window.open(payload.signedUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error("Unable to open CV", err.message || "Please try again.");
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Role capacity overview */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E9EF] pb-3">
          <div>
            <h2 className="text-sm font-semibold text-[#191B23]">Role Capacity</h2>
            <p className="text-xs text-[#717784]">
              Approvals lock role capacity transactionally in PostgreSQL.
            </p>
          </div>
          <Link
            href={`/projects/${project.slug}/edit`}
            className="text-xs font-semibold text-[#7F5AF0] hover:underline"
          >
            Edit Role Openings
          </Link>
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          {roles.map((role) => (
            <div
              key={role.id}
              className="flex items-center gap-2 rounded-xl border border-[#E8E9EF] bg-[#F8F9FC] px-3 py-2 text-xs"
            >
              <span className="font-semibold text-[#191B23]">{role.title}</span>
              <Badge variant={role.is_open && role.available > 0 ? "success" : "neutral"}>
                {role.filled}/{role.openings} filled
              </Badge>
            </div>
          ))}
        </div>
      </Card>

      {/* Filter tabs */}
      <div className="flex flex-wrap items-center gap-6 border-b border-[#E8E9EF]">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          const count =
            tab.id === "all"
              ? requests.length
              : requests.filter((r) => r.status === tab.id).length;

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
              {tab.label} ({count})
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title={`No ${activeTab === "all" ? "" : activeTab} applications`}
          description="When candidates apply for open roles on this project, their applications and private CVs will appear here."
        />
      ) : (
        <div className="flex flex-col gap-4">
          {filtered.map((req) => {
            const applicant = req.applicant;
            const roleInfo = roleMap.get(req.project_role_id);
            const hasCapacity = Boolean(
              roleInfo && roleInfo.is_open && roleInfo.available > 0
            );
            const meta = STATUS_BADGE[req.status] || STATUS_BADGE.pending;

            return (
              <Card key={req.id} className="rounded-2xl">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    <Avatar
                      src={applicant?.avatar_url}
                      name={applicant?.full_name || "Applicant"}
                      size="md"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        {applicant?.username ? (
                          <Link
                            href={`/profile/${applicant.username}`}
                            className="text-base font-semibold text-[#191B23] hover:text-[#7F5AF0]"
                          >
                            {applicant.full_name}
                          </Link>
                        ) : (
                          <span className="text-base font-semibold text-[#191B23]">
                            {applicant?.full_name || "Applicant"}
                          </span>
                        )}
                        {applicant?.username && (
                          <span className="font-mono text-xs text-[#717784]">
                            @{applicant.username}
                          </span>
                        )}
                        <Badge variant={meta.variant}>{meta.label}</Badge>
                      </div>

                      {applicant?.headline && (
                        <p className="mt-0.5 text-xs text-[#717784]">
                          {applicant.headline}
                        </p>
                      )}

                      <p className="mt-1 text-xs text-[#717784]">
                        Applied for{" "}
                        <strong className="text-[#191B23]">
                          {req.role?.title || roleInfo?.title || "Role"}
                        </strong>{" "}
                        · {new Date(req.created_at).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {req.resume_path && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        loading={downloadingId === req.id}
                        onClick={() => handleViewCv(req)}
                      >
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>View CV</span>
                      </Button>
                    )}

                    {req.portfolio_url && (
                      <a
                        href={req.portfolio_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E8E9EF] bg-[#F8F9FC] px-3 text-xs font-medium text-[#191B23] hover:border-[#7F5AF0]"
                      >
                        <span>Portfolio</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>

                <p className="mt-4 rounded-xl border border-[#E8E9EF] bg-[#F8F9FC] p-3.5 text-sm leading-relaxed text-[#191B23]/90 whitespace-pre-line">
                  {req.cover_letter}
                </p>

                {req.status === "pending" && (
                  <div className="mt-4 flex flex-col gap-3 border-t border-[#E8E9EF] pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <span className="text-xs text-[#717784]">
                      {hasCapacity
                        ? `${roleInfo.available} opening(s) remaining in this role.`
                        : "Role is currently full or closed. Reject or increase openings to approve."}
                    </span>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busyId === req.id}
                        onClick={() => handleReject(req)}
                      >
                        <X className="h-3.5 w-3.5 text-[#DC2626]" aria-hidden="true" />
                        <span>Reject</span>
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        loading={busyId === req.id}
                        disabled={!hasCapacity}
                        onClick={() => handleApprove(req)}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Approve Member</span>
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
