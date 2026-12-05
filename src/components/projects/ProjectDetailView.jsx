"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Clock,
  Code2,
  Crown,
  ExternalLink,
  FileText,
  FolderKanban,
  Globe,
  Info,
  Lock,
  Pencil,
  Plus,
  Send,
  ShieldCheck,
  Tag,
  UserPlus,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/Toast";
import Avatar from "@/components/ui/Avatar";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import SaveProjectButton from "@/components/projects/SaveProjectButton";
import ApplyModal from "@/components/projects/ApplyModal";

const STATUS_LABEL = {
  open: "Open",
  in_progress: "Active / In Progress",
  completed: "Completed",
  archived: "Archived",
};

function formatDate(dateVal) {
  if (!dateVal) return null;
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(dateVal));
  } catch {
    return null;
  }
}

export default function ProjectDetailView({
  project,
  roles = [],
  members = [],
  userId = null,
  isOwner = false,
  isMember = false,
  isSaved = false,
  pendingRequest = null,
  pendingOwnerCount = 0,
}) {
  const router = useRouter();
  const toast = useToast();

  // Only About and Team tabs (no Activity tab per user instruction)
  const [activeTab, setActiveTab] = useState("about");
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [withdrawing, setWithdrawing] = useState(false);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);

  const canAcceptStatus =
    project.visibility === "public" &&
    (project.status === "open" || project.status === "in_progress");

  const openRoles = useMemo(
    () => roles.filter((r) => r.is_open && r.available > 0),
    [roles]
  );

  const totalRoleOpenings = useMemo(
    () => roles.reduce((sum, r) => sum + (r.openings || 0), 0),
    [roles]
  );

  const availablePositionsCount = useMemo(
    () =>
      roles.reduce(
        (sum, r) => sum + (r.is_open ? Math.max(r.available || 0, 0) : 0),
        0
      ),
    [roles]
  );

  const aggregatedSkills = useMemo(() => {
    const map = new Map();
    roles.forEach((role) => {
      [...(role.requiredSkills || []), ...(role.preferredSkills || [])].forEach(
        (sk) => {
          if (sk && !map.has(sk.id)) map.set(sk.id, sk);
        }
      );
    });
    return Array.from(map.values());
  }, [roles]);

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
      toast.info("Application withdrawn");
      setConfirmWithdraw(false);
      router.refresh();
    } catch (err) {
      toast.error("Could not withdraw", err.message || "Please try again.");
    } finally {
      setWithdrawing(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link
          href="/discover"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#717784] hover:text-[#191B23]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Discover</span>
        </Link>
      </div>

        {/* Withdraw Confirmation Modal */}
{confirmWithdraw && (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="withdraw-title"
      className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
    >
      <h2
        id="withdraw-title"
        className="text-lg font-bold text-[#191B23]"
      >
        Withdraw Application?
      </h2>

      <p className="mt-2 text-sm leading-relaxed text-[#717784]">
        Are you sure you want to withdraw your request to join this project?
        This action cannot be undone.
      </p>

      <div className="mt-6 flex justify-end gap-2">
        <button
          type="button"
          onClick={() => setConfirmWithdraw(false)}
          disabled={withdrawing}
          className="rounded-lg border border-[#E8E9EF] px-4 py-2 text-sm font-medium text-[#717784] hover:bg-[#F8F9FC] disabled:opacity-50"
        >
          Cancel
        </button>

        <button
          type="button"
          onClick={handleWithdraw}
          disabled={withdrawing}
          className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
        >
          {withdrawing ? "Withdrawing..." : "Yes, Withdraw"}
        </button>
      </div>
    </div>
  </div>
)}

      {/* Main 2-Column Layout matching Design 2 */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* Left 8 Columns */}
        <div className="flex flex-col gap-5 xl:col-span-8">
          {/* Header Card with Cover + Title + Save + About/Team Tabs */}
          <Card padding={false} className="overflow-hidden rounded-2xl">
            <div className="p-6">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                  {project.cover_image_url ? (
                    <img
                      src={project.cover_image_url}
                      alt={project.title}
                      className="h-24 w-24 shrink-0 rounded-2xl border border-[#E8E9EF] object-cover sm:h-28 sm:w-28"
                    />
                  ) : (
                    <span className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#7F5AF0] to-[#5B36D6] text-white shadow-sm sm:h-28 sm:w-28">
                      <FolderKanban className="h-10 w-10" aria-hidden="true" />
                    </span>
                  )}

                  <div>
                    <h1 className="text-2xl font-bold text-[#191B23] sm:text-3xl">
                      {project.title}
                    </h1>

                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {project.category && (
                        <Badge variant="primary">
                          <Code2 className="h-3 w-3" aria-hidden="true" />
                          {project.category}
                        </Badge>
                      )}
                      <Badge
                        variant={project.visibility === "public" ? "success" : "warning"}
                      >
                        {project.visibility === "private" ? (
                          <Lock className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <Globe className="h-3 w-3" aria-hidden="true" />
                        )}
                        {project.visibility === "public" ? "Public" : "Private"}
                      </Badge>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[#717784]">
                      {project.owner && (
                        <Link
                          href={`/profile/${project.owner.username}`}
                          className="flex items-center gap-2 text-[#191B23] hover:text-[#7F5AF0]"
                        >
                          <Avatar
                            src={project.owner.avatar_url}
                            name={project.owner.full_name}
                            size="sm"
                            className="h-6 w-6 text-[10px]"
                          />
                          <div>
                            <span className="font-semibold">
                              {project.owner.full_name}
                            </span>
                            <span className="ml-1 font-mono text-[11px] text-[#717784]">
                              @{project.owner.username}
                            </span>
                          </div>
                        </Link>
                      )}

                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatDate(project.created_at)}
                      </span>
                    </div>
                  </div>
                </div>

                {userId && (
                  <SaveProjectButton
                    projectId={project.id}
                    userId={userId}
                    initialSaved={isSaved}
                    showLabel
                    className="self-start"
                  />
                )}
              </div>
            </div>

            {/* 2 Tabs Only: About & Team */}
            <div className="flex items-center gap-6 border-t border-[#E8E9EF] px-6">
              {[
                { id: "about", label: "About" },
                { id: "team", label: `Team (${members.length})` },
              ].map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative py-3.5 text-sm font-medium transition-colors cursor-pointer ${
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
          </Card>

          {activeTab === "about" ? (
            <>
              {/* About This Project */}
              <Card className="rounded-2xl">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[#7F5AF0]" aria-hidden="true" />
                  <h2 className="text-base font-bold text-[#191B23]">
                    About This Project
                  </h2>
                </div>
                {project.short_description && (
                  <p className="mt-3 text-sm font-medium text-[#191B23]">
                    {project.short_description}
                  </p>
                )}
                <p className="mt-2.5 text-sm leading-relaxed text-[#717784] whitespace-pre-line">
                  {project.description}
                </p>

                {(project.repository_url || project.demo_url) && (
                  <div className="mt-5 flex flex-wrap gap-3 border-t border-[#E8E9EF] pt-4">
                    {project.repository_url && (
                      <a
                        href={project.repository_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8E9EF] bg-[#F8F9FC] px-3 py-1.5 text-xs font-medium text-[#191B23] hover:border-[#7F5AF0]/40"
                      >
                        <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>GitHub Repository</span>
                        <ExternalLink className="h-3 w-3 text-[#717784]" />
                      </a>
                    )}
                    {project.demo_url && (
                      <a
                        href={project.demo_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8E9EF] bg-[#F8F9FC] px-3 py-1.5 text-xs font-medium text-[#191B23] hover:border-[#7F5AF0]/40"
                      >
                        <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Live Demo</span>
                        <ExternalLink className="h-3 w-3 text-[#717784]" />
                      </a>
                    )}
                  </div>
                )}
              </Card>

              {/* Required Skills */}
              <Card className="rounded-2xl">
                <div className="flex items-center gap-2">
                  <Tag className="h-4 w-4 text-[#7F5AF0]" aria-hidden="true" />
                  <h2 className="text-base font-bold text-[#191B23]">
                    Required Skills
                  </h2>
                </div>
                {aggregatedSkills.length === 0 ? (
                  <p className="mt-2 text-xs text-[#717784]">
                    No specific skills listed yet.
                  </p>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {aggregatedSkills.map((sk) => (
                      <Badge key={sk.id} variant="primary">
                        {sk.name}
                      </Badge>
                    ))}
                  </div>
                )}
              </Card>

              {/* Roles & Openings */}
              <Card className="rounded-2xl">
                <div className="flex items-center justify-between border-b border-[#E8E9EF] pb-3">
                  <h2 className="text-base font-bold text-[#191B23]">
                    Open Roles &amp; Positions
                  </h2>
                  <span className="text-xs text-[#717784]">
                    {openRoles.length} accepting applications
                  </span>
                </div>

                {roles.length === 0 ? (
                  <p className="mt-3 text-xs text-[#717784]">
                    No roles defined for this project yet.
                  </p>
                ) : (
                  <div className="mt-4 flex flex-col gap-3">
                    {roles.map((role) => {
                      const isAccepting =
                        role.is_open && role.available > 0 && canAcceptStatus;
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
                            <h3 className="text-sm font-semibold text-[#191B23]">
                              {role.title}
                            </h3>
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
                            <p className="mt-1.5 text-xs text-[#717784]">
                              {role.description}
                            </p>
                          )}

                          {(role.requiredSkills.length > 0 ||
                            role.preferredSkills.length > 0) && (
                            <div className="mt-2.5 flex flex-wrap gap-1.5">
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
              </Card>

              {/* Team Members Preview Card (matching Design 2) */}
              <Card className="rounded-2xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-[#7F5AF0]" aria-hidden="true" />
                    <h2 className="text-base font-bold text-[#191B23]">
                      Team Members
                    </h2>
                  </div>
                  {members.length > 3 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab("team")}
                      className="text-xs font-semibold text-[#7F5AF0] hover:underline cursor-pointer"
                    >
                      View all →
                    </button>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-4">
                  {members.slice(0, 4).map((member) => {
                    const name = member.profile?.full_name || "Member";
                    const href = member.profile?.username
                      ? `/profile/${member.profile.username}`
                      : null;

                    return (
                      <div key={member.id} className="flex items-center gap-2.5">
                        <Avatar
                          src={member.profile?.avatar_url}
                          name={name}
                          size="md"
                        />
                        <div>
                          {href ? (
                            <Link
                              href={href}
                              className="block text-xs font-semibold text-[#191B23] hover:text-[#7F5AF0]"
                            >
                              {name}
                            </Link>
                          ) : (
                            <p className="text-xs font-semibold text-[#191B23]">
                              {name}
                            </p>
                          )}
                          <Badge variant="primary" className="mt-0.5 text-[10px]">
                            {member.roleTitle}
                          </Badge>
                        </div>
                      </div>
                    );
                  })}

                  {members.length > 4 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab("team")}
                      className="rounded-lg border border-[#E8E9EF] bg-[#F8F9FC] px-3 py-1.5 text-xs font-medium text-[#717784] hover:text-[#191B23] cursor-pointer"
                    >
                      +{members.length - 4} more
                    </button>
                  )}
                </div>
              </Card>
            </>
          ) : (
            /* Team Tab */
            <Card className="rounded-2xl">
              <div className="flex items-center justify-between border-b border-[#E8E9EF] pb-3">
                <h2 className="text-base font-bold text-[#191B23]">
                  Active Team Members ({members.length})
                </h2>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {members.map((member) => {
                  const name = member.profile?.full_name || "Team Member";
                  const href = member.profile?.username
                    ? `/profile/${member.profile.username}`
                    : null;

                  return (
                    <div
                      key={member.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#E8E9EF] bg-[#F8F9FC] p-3.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar
                          src={member.profile?.avatar_url}
                          name={name}
                          size="md"
                        />
                        <div className="min-w-0">
                          {href ? (
                            <Link
                              href={href}
                              className="block truncate text-sm font-semibold text-[#191B23] hover:text-[#7F5AF0]"
                            >
                              {name}
                            </Link>
                          ) : (
                            <p className="truncate text-sm font-semibold text-[#191B23]">
                              {name}
                            </p>
                          )}
                          <p className="truncate text-xs text-[#717784]">
                            {member.roleTitle}
                          </p>
                        </div>
                      </div>
                      <Badge
                        variant={
                          member.membership_type === "owner" ? "primary" : "neutral"
                        }
                      >
                        {member.membership_type === "owner" ? "Owner" : "Member"}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
        </div>

        {/* Right 4 Columns (matching Design 2) */}
        <div className="flex flex-col gap-5 xl:col-span-4">
          {/* Primary Action Card */}
          {isOwner ? (
            <Card className="rounded-2xl flex flex-col gap-2.5">
              <Link
                href={`/projects/${project.slug}/workspace`}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#7F5AF0] px-4 text-sm font-semibold text-white hover:bg-[#6B46E5]"
              >
                <FolderKanban className="h-4 w-4" aria-hidden="true" />
                <span>Open Workspace</span>
              </Link>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href={`/projects/${project.slug}/workspace/applications`}
                  className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-[#E8E9EF] bg-white px-3 text-xs font-semibold text-[#191B23] hover:border-[#7F5AF0]"
                >
                  <span>Applications</span>
                  {pendingOwnerCount > 0 && (
                    <span className="rounded-full bg-[#7F5AF0] px-1.5 text-[10px] text-white">
                      {pendingOwnerCount}
                    </span>
                  )}
                </Link>
                <Link
                  href={`/projects/${project.slug}/edit`}
                  className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-[#E8E9EF] bg-white px-3 text-xs font-semibold text-[#191B23] hover:border-[#7F5AF0]"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </Link>
              </div>
            </Card>
          ) : isMember ? (
            <Card className="rounded-2xl flex flex-col gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#15803D]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>You are an active member</span>
              </div>
              <Link
                href={`/projects/${project.slug}/workspace`}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#7F5AF0] px-4 text-sm font-semibold text-white hover:bg-[#6B46E5]"
              >
                <FolderKanban className="h-4 w-4" aria-hidden="true" />
                <span>Open Workspace</span>
              </Link>
            </Card>
          ) : pendingRequest ? (
            <Card className="rounded-2xl flex flex-col gap-3">
              <div className="flex items-start gap-2">
                <Clock className="mt-0.5 h-4 w-4 text-[#7F5AF0]" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-[#191B23]">
                    Application Pending
                  </p>
                  <p className="text-xs text-[#717784]">
                    Applied for <strong>{pendingRequest.roleTitle}</strong>
                  </p>
                </div>
              </div>
           <Button
  type="button"
  variant="outline"
  size="sm"
  onClick={() => setConfirmWithdraw(true)}
  className="w-full"
>
  Withdraw Request
</Button>
            </Card>
          ) : openRoles.length > 0 && canAcceptStatus ? (
            <div className="flex flex-col gap-3">
              {userId ? (
                <Button
                  type="button"
                  onClick={() => openApplyForRole("")}
                  className="h-12 w-full rounded-xl text-sm font-semibold shadow-sm"
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>Request to Join</span>
                </Button>
              ) : (
                <Link
                  href={`/login?next=/projects/${project.slug}`}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#7F5AF0] px-4 text-sm font-semibold text-white shadow-sm hover:bg-[#6B46E5]"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>Sign In to Join</span>
                </Link>
              )}

              <div className="flex items-start gap-2.5 rounded-2xl border border-[#E9E5FF] bg-[#F4F1FF]/70 p-4 text-xs text-[#6B46E5]">
                <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Join this project and collaborate with an amazing team!
                </span>
              </div>
            </div>
          ) : null}

          {/* Project Details Summary Card */}
          <Card className="rounded-2xl">
            <div className="flex items-center gap-2 border-b border-[#E8E9EF] pb-3">
              <Info className="h-4 w-4 text-[#7F5AF0]" aria-hidden="true" />
              <h2 className="text-sm font-bold text-[#191B23]">Project Details</h2>
            </div>

            <dl className="mt-4 flex flex-col gap-3 text-xs">
              <div className="flex items-center justify-between">
                <dt className="inline-flex items-center gap-2 text-[#717784]">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  Team Size
                </dt>
                <dd className="font-semibold text-[#191B23]">
                  {members.length} / {totalRoleOpenings + 1}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="inline-flex items-center gap-2 text-[#717784]">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  Max Team Size
                </dt>
                <dd className="font-semibold text-[#191B23]">
                  {totalRoleOpenings + 1}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="inline-flex items-center gap-2 text-[#717784]">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Available Positions
                </dt>
                <dd className="font-semibold text-[#191B23]">
                  {availablePositionsCount}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="inline-flex items-center gap-2 text-[#717784]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#16A34A]" />
                  Status
                </dt>
                <dd className="font-semibold text-[#16A34A]">
                  {STATUS_LABEL[project.status] || "Open"}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="inline-flex items-center gap-2 text-[#717784]">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  Expected Timeline
                </dt>
                <dd className="font-semibold text-[#191B23]">
                  {formatDate(project.target_completion_date) || "Flexible"}
                </dd>
              </div>
            </dl>
          </Card>

          {/* Project Owner Card */}
          {project.owner && (
            <Card className="rounded-2xl">
              <div className="flex items-center gap-2 border-b border-[#E8E9EF] pb-3">
                <Crown className="h-4 w-4 text-[#7F5AF0]" aria-hidden="true" />
                <h2 className="text-sm font-bold text-[#191B23]">Project Owner</h2>
              </div>

              <div className="mt-4 flex items-center gap-3">
                <Avatar
                  src={project.owner.avatar_url}
                  name={project.owner.full_name}
                  size="lg"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#191B23]">
                    {project.owner.full_name}
                  </p>
                  <p className="truncate font-mono text-xs text-[#717784]">
                    @{project.owner.username}
                  </p>
                </div>
              </div>

              <Link
                href={`/profile/${project.owner.username}`}
                className="mt-4 inline-flex h-9 w-full items-center justify-center rounded-lg border border-[#E8E9EF] bg-white text-xs font-semibold text-[#191B23] hover:border-[#7F5AF0] hover:text-[#7F5AF0]"
              >
                View Profile
              </Link>
            </Card>
          )}
        </div>
      </div>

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
    </div>
  );
}
