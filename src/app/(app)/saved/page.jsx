import Link from "next/link";
import { redirect } from "next/navigation";
import { Bookmark } from "lucide-react";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { listPublicProjects } from "@/lib/services/projects";
import ProjectCard from "@/components/projects/ProjectCard";
import EmptyState from "@/components/ui/EmptyState";

export const metadata = {
  title: "Saved Projects",
};

export default async function SavedProjectsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/saved");
  }

  const supabase = await createClient();
  const { data: savedRows } = await supabase
    .from("saved_projects")
    .select("project_id")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const savedIds = (savedRows || []).map((r) => r.project_id);
  const savedSet = new Set(savedIds);

  let savedProjects = [];
  if (savedIds.length > 0) {
    const { projects } = await listPublicProjects(supabase, { pageSize: 50 });
    savedProjects = projects.filter((p) => savedSet.has(p.id));
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#191B23]">Saved Projects</h1>
          <p className="mt-1 text-sm text-[#717784]">
            Projects you bookmarked to revisit or apply to later.
          </p>
        </div>

        <Link
          href="/discover"
          className="inline-flex h-10 items-center rounded-lg border border-[#E8E9EF] bg-white px-4 text-sm font-medium text-[#191B23] hover:bg-[#F8F9FC] self-start"
        >
          Discover More
        </Link>
      </div>

      {savedProjects.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title="No saved projects yet"
          description="Bookmark interesting projects from Discover or your Dashboard to keep track of them here."
          action={
            <Link
              href="/discover"
              className="inline-flex h-10 items-center rounded-lg bg-[#7F5AF0] px-4 text-sm font-medium text-white hover:bg-[#6B46E5]"
            >
              Explore Projects
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {savedProjects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              currentUserId={user.id}
              isSaved
              primaryVariant="solid"
            />
          ))}
        </div>
      )}
    </div>
  );
}
