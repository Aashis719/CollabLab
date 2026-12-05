"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink, FileText, FolderKanban } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/Toast";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";

const STATUS_BADGE = {
  pending: { label: "Pending", variant: "warning" },
  approved: { label: "Approved", variant: "success" },
  rejected: { label: "Rejected", variant: "danger" },
  withdrawn: { label: "Withdrawn", variant: "neutral" },
};

const TABS = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Rejected" },
  { id: "withdrawn", label: "Withdrawn" },
];

export default function MyApplicationsList({ initialApplications = [] }) {
  const router = useRouter();
  const toast = useToast();

  const [applications, setApplications] = useState(initialApplications);
  const [activeTab, setActiveTab] = useState("all");
  const [withdrawingId, setWithdrawingId] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);

  const filtered = useMemo(() => {
    if (activeTab === "all") return applications;
    return applications.filter((a) => a.status === activeTab);
  }, [applications, activeTab]);

  async function handleWithdraw(requestId) {
    setWithdrawingId(requestId);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("withdraw_join_request", {
        p_request_id: requestId,
      });

      if (error) throw error;

      setApplications((prev) =>
        prev.map((app) =>
          app.id === requestId ? { ...app, status: "withdrawn" } : app
        )
      );
      toast.info("Application withdrawn");
      router.refresh();
    } catch (err) {
      toast.error("Could not withdraw", err.message || "Please try again.");
    } finally {
      setWithdrawingId(null);
    }
  }

  async function handleDownloadCv(app) {
    if (!app.resume_path) return;
    setDownloadingId(app.id);
    try {
      const res = await fetch("/api/resumes/signed-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumePath: app.resume_path }),
      });

      const payload = await res.json();
      if (!res.ok || !payload.signedUrl) {
        throw new Error(payload.error || "Could not open CV");
      }

      window.open(payload.signedUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error("Download failed", err.message || "Unable to open CV.");
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-6 border-b border-[#E8E9EF]">
        {TABS.map((tab) => {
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

      {filtered.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No applications here"
          description="Explore public projects and apply to an open role to collaborate with a team."
          action={
            <Link
              href="/discover"
              className="inline-flex h-9 items-center rounded-lg bg-[#7F5AF0] px-4 text-xs font-semibold text-white hover:bg-[#6B46E5]"
            >
              Discover Projects
            </Link>
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          {filtered.map((app) => {
            const meta = STATUS_BADGE[app.status] || STATUS_BADGE.pending;
            const proj = app.projects;

            return (
              <Card key={app.id} className="rounded-2xl">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      {proj ? (
                        <Link
                          href={`/projects/${proj.slug}`}
                          className="text-base font-semibold text-[#191B23] hover:text-[#7F5AF0]"
                        >
                          {proj.title}
                        </Link>
                      ) : (
                        <span className="text-base font-semibold text-[#191B23]">
                          Project
                        </span>
                      )}
                      <Badge variant={meta.variant}>{meta.label}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-[#717784]">
                      Role:{" "}
                      <strong className="text-[#191B23]">
                        {app.project_roles?.title || "Role"}
                      </strong>{" "}
                      · Submitted {new Date(app.created_at).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {app.resume_path && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        loading={downloadingId === app.id}
                        onClick={() => handleDownloadCv(app)}
                      >
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>View CV</span>
                      </Button>
                    )}

                    {app.portfolio_url && (
                      <a
                        href={app.portfolio_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E8E9EF] bg-[#F8F9FC] px-3 text-xs font-medium text-[#191B23] hover:border-[#7F5AF0]"
                      >
                        <span>Portfolio</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}

                    {app.status === "pending" && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        loading={withdrawingId === app.id}
                        onClick={() => handleWithdraw(app.id)}
                      >
                        Withdraw
                      </Button>
                    )}
                  </div>
                </div>

                <p className="mt-3 rounded-xl border border-[#E8E9EF] bg-[#F8F9FC] p-3 text-xs leading-relaxed text-[#191B23]/90 whitespace-pre-line">
                  {app.cover_letter}
                </p>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
