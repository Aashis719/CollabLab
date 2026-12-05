"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Compass } from "lucide-react";
import ProjectCard from "@/components/projects/ProjectCard";
import EmptyState from "@/components/ui/EmptyState";

const DASHBOARD_CATEGORIES = [
  "All",
  "Web Development",
  "Mobile App",
  "AI / ML",
  "UI/UX Design",
  "Other",
];

export default function DashboardDiscoverFeed({
  projects = [],
  currentUserId = null,
  savedProjectIds = [],
}) {
  const [selectedCategory, setSelectedCategory] = useState("All");
  const savedSet = useMemo(() => new Set(savedProjectIds), [savedProjectIds]);

  const filtered = useMemo(() => {
    if (selectedCategory === "All") return projects.slice(0, 6);
    if (selectedCategory === "Other") {
      const known = new Set(DASHBOARD_CATEGORIES.slice(1, -1));
      return projects.filter((p) => !known.has(p.category)).slice(0, 6);
    }
    return projects.filter((p) => p.category === selectedCategory).slice(0, 6);
  }, [projects, selectedCategory]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {DASHBOARD_CATEGORIES.map((category) => {
          const active = selectedCategory === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? "bg-[#7F5AF0] text-white"
                  : "border border-[#E8E9EF] bg-white text-[#717784] hover:text-[#191B23]"
              }`}
            >
              {category === "UI/UX Design" ? "Design" : category}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Compass}
          title="No public projects available yet"
          description="Public projects created by you or other members will appear here."
          action={
            <Link
              href="/discover"
              className="inline-flex h-9 items-center rounded-lg bg-[#7F5AF0] px-4 text-xs font-semibold text-white hover:bg-[#6B46E5]"
            >
              Open Discover
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              currentUserId={currentUserId}
              isSaved={savedSet.has(project.id)}
              primaryVariant="solid"
            />
          ))}
        </div>
      )}
    </div>
  );
}
