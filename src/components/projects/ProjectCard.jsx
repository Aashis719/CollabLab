
import Link from "next/link";
import {
  Calendar,
  Code2,
  FolderKanban,
  Layers,
  Sparkles,
} from "lucide-react";

import Avatar from "@/components/ui/Avatar";
import Badge from "@/components/ui/Badge";
import SaveProjectButton from "@/components/projects/SaveProjectButton";

const STATUS_META = {
  open: { label: "Open", variant: "success" },
  in_progress: { label: "In Progress", variant: "primary" },
  completed: { label: "Completed", variant: "neutral" },
  archived: { label: "Archived", variant: "neutral" },
};

function renderCategoryIcon(category) {
  const lower = String(category || "").toLowerCase();

  if (lower.includes("ai") || lower.includes("data")) {
    return <Sparkles className="h-5 w-5" />;
  }

  if (lower.includes("web") || lower.includes("mobile")) {
    return <Code2 className="h-5 w-5" />;
  }

  if (lower.includes("design")) {
    return <Layers className="h-5 w-5" />;
  }

  return <FolderKanban className="h-5 w-5" />;
}

function formatShortDate(dateVal) {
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

export default function ProjectCard({
  project,
  showOwnerEdit = false,
  badgeOverride = null,
  currentUserId = null,
  isSaved = false,
  primaryVariant = "outline",
}) {
  const statusMeta = STATUS_META[project.status] || STATUS_META.open;

  const visibleMembers = (project.activeMembers || []).slice(0, 3);

  const extraMembersCount = Math.max(
    (project.activeMemberCount || 0) - visibleMembers.length,
    0
  );

  const targetDate = formatShortDate(project.target_completion_date);

  return (
    <div className="flex h-full flex-col rounded-2xl border border-[#E8E9EF] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)] transition-all duration-200 hover:border-[#D9D1FA] hover:shadow-md">

      {/* Header */}
      <div className="flex items-center justify-between">

        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E9E5FF] text-[#7F5AF0]">
          {renderCategoryIcon(project.category)}
        </span>

        <Badge variant={statusMeta.variant}>
          {statusMeta.label}
        </Badge>
      </div>

      {/* Project Information */}
      <Link
        href={`/projects/${project.slug}`}
        className="mt-3 block group"
      >
        <h3 className="line-clamp-1 text-[16px] font-semibold tracking-tight text-[#191B23] group-hover:text-[#7F5AF0]">
          {project.title}
        </h3>
      </Link>

      <p className="mt-1 line-clamp-2 min-h-[36px] text-[12px] leading-[1.6] text-[#717784]">
        {project.short_description || project.description}
      </p>

      {/* Members + Category */}
      <div className="mt-3 flex items-center justify-between gap-2">

        <div className="flex min-w-0 items-center">
          {visibleMembers.length > 0 ? (
            <div className="flex -space-x-2">
              {visibleMembers.map((member) => (
                <Avatar
                  key={member.id}
                  src={member.profile?.avatar_url}
                  name={member.profile?.full_name || "Member"}
                  size="sm"
                  className="h-7 w-7 border-2 border-white text-[10px]"
                />
              ))}
            </div>
          ) : null}

          {extraMembersCount > 0 && (
            <span className="ml-2 text-[11px] font-medium text-[#717784]">
              +{extraMembersCount}
            </span>
          )}

          {visibleMembers.length === 0 && (
            <span className="text-[11px] text-[#717784]">
              {project.activeMemberCount || 1} members
            </span>
          )}
        </div>

        {project.category && (
          <span className="max-w-[55%] truncate rounded-full bg-[#F1EDFF] px-2.5 py-1 text-[10px] font-medium text-[#6B46E5]">
            {project.category}
          </span>
        )}
      </div>

      {/* Footer */}
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E8E9EF] pt-3 text-[11px] text-[#555B68]">

        {targetDate ? (
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-[#717784]" />
            <span className="truncate">Due {targetDate}</span>
          </span>
        ) : (
          <span className="text-[#A0A4AE]">No deadline</span>
        )}

        <span className="shrink-0 font-medium text-[#16A34A]">
          {project.availableSpots > 0
            ? `${project.availableSpots} ${
                project.availableSpots === 1 ? "spot" : "spots"
              }`
            : "Full"}
        </span>
      </div>

      {/* Existing Actions */}
      <div className="mt-3 flex items-center gap-2">

        <Link
          href={`/projects/${project.slug}`}
          className={
            primaryVariant === "solid"
              ? "inline-flex h-9 flex-1 items-center justify-center rounded-lg bg-[#7F5AF0] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#6B46E5]"
              : "inline-flex h-9 flex-1 items-center justify-center rounded-lg border border-[#E8E9EF] bg-white px-3 text-xs font-semibold text-[#191B23] transition-colors hover:border-[#7F5AF0] hover:text-[#7F5AF0]"
          }
        >
          View Details
        </Link>

        {showOwnerEdit && (
          <Link
            href={`/projects/${project.slug}/edit`}
            className="inline-flex h-9 items-center justify-center rounded-lg bg-[#E9E5FF] px-3 text-xs font-semibold text-[#6B46E5] transition-colors hover:bg-[#7F5AF0] hover:text-white"
          >
            Manage
          </Link>
        )}

        {currentUserId && (
          <SaveProjectButton
            projectId={project.id}
            userId={currentUserId}
            initialSaved={isSaved}
          />
        )}
      </div>
    </div>
  );
}
