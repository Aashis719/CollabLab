"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Calendar,
  CheckSquare,
  ChevronRight,
  ExternalLink,
  FolderKanban,
  Home,
  Lock,
  MessageSquare,
  Pencil,
  Users,
} from "lucide-react";
import Badge from "@/components/ui/Badge";
import Avatar from "@/components/ui/Avatar";

const STATUS_BADGE = {
  open: { label: "Open", variant: "success" },
  in_progress: { label: "In Progress", variant: "primary" },
  completed: { label: "Completed", variant: "success" },
  archived: { label: "Archived", variant: "neutral" },
};

export default function WorkspaceHeader({
  project,
  isOwner = false,
  pendingApplicationsCount = 0,
}) {
  const pathname = usePathname();
  const basePath = `/projects/${project.slug}/workspace`;
  const statusMeta = STATUS_BADGE[project.status] || STATUS_BADGE.open;

  const tabs = [
    { href: basePath, label: "Overview", icon: Home, exact: true },
    { href: `${basePath}/tasks`, label: "Tasks", icon: CheckSquare },
    { href: `${basePath}/chat`, label: "Chat", icon: MessageSquare },
    { href: `${basePath}/analytics`, label: "Analytics", icon: BarChart3 },
  ];

  if (isOwner) {
    tabs.push({
      href: `${basePath}/applications`,
      label: "Applications",
      icon: Users,
      badge: pendingApplicationsCount,
    });
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Breadcrumb */}
      <nav className="flex flex-wrap items-center gap-1.5 text-xs text-[#717784]">
        <Link
          href="/projects"
          className="inline-flex items-center gap-1 hover:text-[#191B23]"
        >
          <Home className="h-3.5 w-3.5" aria-hidden="true" />
          <span>My Projects</span>
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="font-semibold text-[#191B23]">{project.title}</span>
      </nav>

      {/* Project Title Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          {project.cover_image_url ? (
            <img
              src={project.cover_image_url}
              alt={project.title}
              className="h-16 w-16 shrink-0 rounded-2xl border border-[#E8E9EF] object-cover"
            />
          ) : (
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#7F5AF0] text-white shadow-sm">
              <FolderKanban className="h-7 w-7" aria-hidden="true" />
            </span>
          )}

          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold text-[#191B23] sm:text-3xl">
                {project.title}
              </h1>
              <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
            </div>

            {project.short_description && (
              <p className="mt-1 text-sm text-[#717784]">{project.short_description}</p>
            )}

            <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-[#717784]">
              {project.category && <Badge variant="primary">{project.category}</Badge>}
              <Badge variant={project.visibility === "public" ? "success" : "warning"}>
                {project.visibility === "private" && (
                  <Lock className="h-3 w-3" aria-hidden="true" />
                )}
                {project.visibility === "public" ? "Public" : "Private"}
              </Badge>

              {project.owner && (
                <span className="inline-flex items-center gap-1.5">
                  <Avatar
                    src={project.owner.avatar_url}
                    name={project.owner.full_name}
                    size="sm"
                    className="h-5 w-5 text-[9px]"
                  />
                  <span>By {project.owner.full_name}</span>
                </span>
              )}

              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                Created {new Date(project.created_at).toLocaleDateString()}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <Link
            href={`/projects/${project.slug}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E8E9EF] bg-white px-3 text-xs font-semibold text-[#191B23] hover:bg-[#F8F9FC]"
          >
            <span>Public View</span>
            <ExternalLink className="h-3.5 w-3.5 text-[#717784]" aria-hidden="true" />
          </Link>

          {isOwner && (
            <Link
              href={`/projects/${project.slug}/edit`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#7F5AF0] px-3.5 text-xs font-semibold text-white hover:bg-[#6B46E5]"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit Project</span>
            </Link>
          )}
        </div>
      </div>

      {/* Workspace Navigation Tabs (matching Image 2 & 4) */}
      <div className="flex flex-wrap items-center gap-6 border-b border-[#E8E9EF]">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = tab.exact
            ? pathname === tab.href
            : pathname === tab.href || pathname.startsWith(`${tab.href}/`);

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`relative inline-flex items-center gap-2 pb-3 text-sm font-medium transition-colors ${
                isActive
                  ? "text-[#6B46E5] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-[#7F5AF0]"
                  : "text-[#717784] hover:text-[#191B23]"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{tab.label}</span>
              {tab.badge > 0 && (
                <span className="rounded-full bg-[#7F5AF0] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  {tab.badge}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
