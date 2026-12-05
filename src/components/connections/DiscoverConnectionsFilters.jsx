"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import Button from "@/components/ui/Button";

export default function DiscoverConnectionsFilters({
  initialQuery = "",
  initialSkillId = "",
  initialSort = "newest",
  skillsCatalog = [],
}) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [skillId, setSkillId] = useState(initialSkillId);
  const [sort, setSort] = useState(initialSort);

  function pushFilters(next = {}) {
    const params = new URLSearchParams();
    const qVal = (next.query ?? query).trim();
    const skillVal = next.skillId ?? skillId;
    const sortVal = next.sort ?? sort;

    if (qVal) params.set("q", qVal);
    if (skillVal) params.set("skill", skillVal);
    if (sortVal && sortVal !== "newest") params.set("sort", sortVal);

    const qs = params.toString();
    router.push(qs ? `/discover/connections?${qs}` : "/discover/connections");
  }

  function handleSubmit(event) {
    event.preventDefault();
    pushFilters();
  }

  function handleClear() {
    setQuery("");
    setSkillId("");
    setSort("newest");
    router.push("/discover/connections");
  }

  const hasFilters = Boolean(query.trim() || skillId || sort !== "newest");

  return (
    <form
      onSubmit={handleSubmit}
      className="grid gap-3 rounded-2xl border border-[#E8E9EF] bg-white p-4 shadow-2xs md:grid-cols-12"
    >
      <div className="relative md:col-span-6">
        <Search
          className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#717784]"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name, username, or headline..."
          aria-label="Search connections"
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
          aria-label="Sort members"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            pushFilters({ sort: e.target.value });
          }}
          className="h-10 w-full rounded-lg border border-[#E8E9EF] bg-white px-3 text-sm text-[#191B23]"
        >
          <option value="newest">Recently Joined</option>
          <option value="name">Name (A–Z)</option>
        </select>
      </div>

      <div className="flex items-center gap-2 md:col-span-1">
        <Button type="submit" className="w-full px-3">
          Go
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
  );
}
