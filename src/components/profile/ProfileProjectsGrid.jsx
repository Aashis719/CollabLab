"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { FolderKanban, Layers, User } from "lucide-react";
import Badge from "@/components/ui/Badge";
import Card from "@/components/ui/Card";

const STATUS_BADGE = {
  open: { label: "Open", variant: "success" },
  in_progress: { label: "Ongoing", variant: "success" },
  completed: { label: "Completed", variant: "neutral" },
  archived: { label: "Archived", variant: "neutral" },
};

const FILTERS = [
  { id: "all", label: "All Projects" },
  { id: "ongoing", label: "Ongoing" },
  { id: "completed", label: "Completed" },
];

export default function ProfileProjectsGrid({ projects = [] }) {
  const [filter, setFilter] = useState("all");

  const filtered = useMemo(() => {
    if (filter === "ongoing") {
      return projects.filter(
        (p) => p.status === "open" || p.status === "in_progress"
      );
    }
    if (filter === "completed") {
      return projects.filter((p) => p.status === "completed");
    }
    return projects.filter((p) => p.status !== "archived");
  }, [projects, filter]);

  return (
    <Card className="rounded-2xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E9EF] pb-3.5">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-[#7F5AF0]" aria-hidden="true" />
          <h2 className="text-base font-bold text-[#191B23] uppercase">Projects</h2>
        </div>

        <div className="flex items-center gap-1.5">
          {FILTERS.map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-[#7F5AF0] text-white"
                    : "bg-[#F8F9FC] text-[#717784] hover:text-[#191B23]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="py-8 text-center text-xs text-[#717784]">
          No projects to display in this view yet.
        </p>
      ) : (
        <div className="mt-4 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((proj) => {
            const meta = STATUS_BADGE[proj.status] || STATUS_BADGE.open;
            return (
              <Link
                key={proj.id}
                href={`/projects/${proj.slug}`}
                className="group flex flex-col justify-between rounded-xl border border-[#E8E9EF] bg-white p-4 shadow-2xs transition-all hover:border-[#7F5AF0]/50 hover:shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E9E5FF] text-[#7F5AF0] transition-colors group-hover:bg-[#7F5AF0] group-hover:text-white">
                      <FolderKanban className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <Badge variant={meta.variant}>{meta.label}</Badge>
                  </div>

                  <h3 className="mt-3 truncate text-sm font-semibold text-[#191B23] group-hover:text-[#6B46E5]">
                    {proj.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#717784] line-clamp-2 min-h-[32px]">
                    {proj.short_description || "Collaborative project on CollabLab."}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E8E9EF] pt-2.5">
                  <p className="inline-flex items-center gap-1.5 truncate text-[11px] font-medium text-[#191B23]">
                    <User className="h-3 w-3 shrink-0 text-[#7F5AF0]" aria-hidden="true" />
                    <span className="truncate">{proj.roleTitle}</span>
                  </p>
                  {/* <span className="shrink-0 rounded-full bg-[#F4F5F9] px-2 py-0.5 text-[10px] font-medium text-[#717784]">
                    {proj.membership_type === "owner" ? "Owner" : " "}
                  </span> */}
                </div>
                  {proj.skills?.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {proj.skills.map((sk) => (
                        <span
                          key={sk.id}
                          className="rounded-md bg-[#F8F9FC] border border-[#E8E9EF] px-1.5 py-0.5 text-[10px] font-medium text-[#191B23]"
                        >
                          {sk.name}
                        </span>
                      ))}
                    </div>
                  )}
              </Link>
            );
          })}
        </div>
      )}
    </Card>
  );
}
