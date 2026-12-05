"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Archive,
  ArrowRight,
  Calendar,
  Code2,
  FolderKanban,
  Layers,
  LayoutGrid,
  Plus,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import Badge from "@/components/ui/Badge";
import EmptyState from "@/components/ui/EmptyState";

const TABS = [
  { id: "all", label: "All Projects", icon: LayoutGrid },
  { id: "created", label: "Created by Me", icon: UserCheck },
  { id: "joined", label: "Joined Projects", icon: Users },
  { id: "archived", label: "Archived", icon: Archive },
];

const STATUS_BADGE = {
  open: { label: "Open", variant: "success" },
  in_progress: { label: "In Progress", variant: "primary" },
  completed: { label: "Completed", variant: "success" },
  archived: { label: "Archived", variant: "neutral" },
};

function renderProjectIcon(category) {
  const lower = String(category || "").toLowerCase();
  if (lower.includes("ai") || lower.includes("data")) {
    return <Sparkles className="h-5 w-5" aria-hidden="true" />;
  }
  if (lower.includes("web") || lower.includes("mobile")) {
    return <Code2 className="h-5 w-5" aria-hidden="true" />;
  }
  if (lower.includes("design")) {
    return <Layers className="h-5 w-5" aria-hidden="true" />;
  }
  return <FolderKanban className="h-5 w-5" aria-hidden="true" />;
}

export default function MyProjectsTabs({ projects = [] }) {
  const [activeTab, setActiveTab] = useState("all");

  const filtered = useMemo(() => {
    if (activeTab === "created") {
      return projects.filter(
        (p) => p.myMembershipType === "owner" && p.status !== "archived"
      );
    }
    if (activeTab === "joined") {
      return projects.filter(
        (p) => p.myMembershipType === "member" && p.status !== "archived"
      );
    }
    if (activeTab === "archived") {
      return projects.filter((p) => p.status === "archived");
    }
    return projects.filter((p) => p.status !== "archived");
  }, [projects, activeTab]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2 border-b border-[#E8E9EF] pb-3">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                isActive
                  ? "border border-[#7F5AF0]/30 bg-white text-[#6B46E5] shadow-2xs"
                  : "text-[#717784] hover:bg-white hover:text-[#191B23]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description="Create your first project or discover public projects to join."
          action={
            <div className="flex flex-wrap justify-center gap-2.5">
              <Link
                href="/projects/new"
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#7F5AF0] px-4 text-xs font-semibold text-white hover:bg-[#6B46E5]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Create Project</span>
              </Link>
              <Link
                href="/discover"
                className="inline-flex h-10 items-center rounded-lg border border-[#E8E9EF] bg-white px-4 text-xs font-semibold text-[#191B23] hover:bg-[#F8F9FC]"
              >
                Discover Projects
              </Link>
            </div>
          }
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {filtered.map((project) => {
            const meta = STATUS_BADGE[project.status] || STATUS_BADGE.open;
            const visibleSkills = (project.skills || []).slice(0, 4);
            const pct = project.progressPct ?? 0;

            return (
              <div
                key={project.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E8E9EF] bg-white p-5 shadow-2xs transition-shadow hover:shadow-md"
              >
                <div className="flex items-start gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E9E5FF] text-[#7F5AF0]">
                    {renderProjectIcon(project.category)}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <Link
                        href={`/projects/${project.slug}/workspace`}
                        className="truncate text-base font-bold text-[#191B23] hover:text-[#7F5AF0]"
                      >
                        {project.title}
                      </Link>
                      <div className="flex items-center gap-1.5">
                        <Badge variant="primary">
                          {project.myMembershipType === "owner" ? "Owner" : "Joined"}
                        </Badge>
                        <Badge variant={meta.variant}>{meta.label}</Badge>
                      </div>
                    </div>

                    <p className="mt-1 text-xs leading-relaxed text-[#717784] line-clamp-2">
                      {project.short_description || project.description}
                    </p>

                    {visibleSkills.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {visibleSkills.map((sk) => (
                          <span
                            key={sk.id}
                            className="rounded-md bg-[#E9E5FF]/50 px-2 py-0.5 text-[11px] font-medium text-[#6B46E5]"
                          >
                            {sk.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-5 border-t border-[#E8E9EF] pt-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#717784]">
                    <div className="flex flex-wrap items-center gap-3">
                      {project.owner && (
                        <span className="inline-flex items-center gap-1.5 text-[#191B23]">
                          <Avatar
                            src={project.owner.avatar_url}
                            name={project.owner.full_name}
                            size="sm"
                            className="h-5 w-5 text-[9px]"
                          />
                          <span className="font-medium">{project.owner.full_name}</span>
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        {project.activeMemberCount}{" "}
                        {project.activeMemberCount === 1 ? "member" : "members"}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        {project.totalTasks || 0} tasks
                      </span>
                    </div>

                    <div className="flex items-center gap-2 min-w-[110px]">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#E8E9EF]">
                        <div
                          className="h-full rounded-full bg-[#7F5AF0]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-semibold text-[#191B23]">
                        {pct}%
                      </span>
                    </div>
                  </div>

                  <div className="mt-3.5 flex flex-wrap items-center gap-2">
                    <Link
                      href={`/projects/${project.slug}/workspace`}
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#7F5AF0] px-3 text-xs font-semibold text-white hover:bg-[#6B46E5]"
                    >
                      <span>Open Workspace</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    <Link
                      href={`/projects/${project.slug}`}
                      className="inline-flex h-9 items-center justify-center rounded-lg border border-[#E8E9EF] bg-white px-3 text-xs font-semibold text-[#191B23] hover:bg-[#F8F9FC]"
                    >
                      Public Page
                    </Link>
                    {project.myMembershipType === "owner" && (
                      <Link
                        href={`/projects/${project.slug}/edit`}
                        className="inline-flex h-9 items-center justify-center rounded-lg bg-[#E9E5FF] px-3 text-xs font-semibold text-[#6B46E5] hover:bg-[#7F5AF0] hover:text-white transition-colors"
                      >
                        Edit
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
