"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { PROJECT_CATEGORIES } from "@/lib/validations/project";
import Button from "@/components/ui/Button";

const CATEGORY_PILLS = ["all", ...PROJECT_CATEGORIES.slice(0, 5)];

export default function DiscoverFilters({
  initialQuery = "",
  initialCategory = "all",
  initialSkillId = "",
  initialStatus = "",
  skillsCatalog = [],
}) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory || "all");
  const [skillId, setSkillId] = useState(initialSkillId);
  const [status, setStatus] = useState(initialStatus);

  function pushFilters(next = {}) {
    const params = new URLSearchParams();
    const qVal = (next.query ?? query).trim();
    const catVal = next.category ?? category;
    const skillVal = next.skillId ?? skillId;
    const statusVal = next.status ?? status;

    if (qVal) params.set("q", qVal);
    if (catVal && catVal !== "all") params.set("category", catVal);
    if (skillVal) params.set("skill", skillVal);
    if (statusVal) params.set("status", statusVal);

    const qs = params.toString();
    router.push(qs ? `/discover?${qs}` : "/discover");
  }

  function handleSubmit(event) {
    event.preventDefault();
    pushFilters();
  }

  function handleClear() {
    setQuery("");
    setCategory("all");
    setSkillId("");
    setStatus("");
    router.push("/discover");
  }

  const hasFilters = Boolean(query.trim() || (category && category !== "all") || skillId || status);

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-[#E8E9EF] bg-white p-5 shadow-2xs">
      <form onSubmit={handleSubmit} className="grid gap-3 md:grid-cols-12">
        <div className="relative md:col-span-5">
          <Search
            className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#717784]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by project title or description..."
            aria-label="Search projects"
            className="h-10 w-full rounded-lg border border-[#E8E9EF] bg-[#F8F9FC] pl-9 pr-3 text-sm text-[#191B23] placeholder:text-[#717784] focus:border-[#7F5AF0] focus:bg-white"
          />
        </div>

        <div className="md:col-span-3">
          <select
            aria-label="Filter by skill"
            value={skillId}
            onChange={(e) => {
              setSkillId(e.target.value);
              pushFilters({ skillId: e.target.value });
            }}
            className="h-10 w-full rounded-lg border border-[#E8E9EF] bg-white px-3 text-sm text-[#191B23]"
          >
            <option value="">All Skills</option>
            {skillsCatalog.map((skill) => (
              <option key={skill.id} value={skill.id}>
                {skill.name}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              pushFilters({ status: e.target.value });
            }}
            className="h-10 w-full rounded-lg border border-[#E8E9EF] bg-white px-3 text-sm text-[#191B23]"
          >
            <option value="">Open &amp; Active</option>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>
        </div>

        <div className="flex items-center gap-2 md:col-span-2">
          <Button type="submit" className="w-full">
            Search
          </Button>
          {hasFilters && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear filters"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E8E9EF] text-[#717784] hover:bg-[#F8F9FC] hover:text-[#191B23] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </form>

      <div className="flex flex-wrap items-center gap-2">
        {CATEGORY_PILLS.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat);
                pushFilters({ category: cat });
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? "bg-[#7F5AF0] text-white"
                  : "border border-[#E8E9EF] bg-[#F8F9FC] text-[#717784] hover:text-[#191B23]"
              }`}
            >
              {cat === "all" ? "All Categories" : cat}
            </button>
          );
        })}
      </div>
    </div>
  );
}
