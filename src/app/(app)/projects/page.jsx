import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { listMyProjects } from "@/lib/services/projects";
import MyProjectsTabs from "@/components/projects/MyProjectsTabs";

export const metadata = {
  title: "My Projects",
};

export default async function MyProjectsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/projects");
  }

  const supabase = await createClient();
  const { projects } = await listMyProjects(supabase, user.id);

  // Attach real task completion progress per project
  const projectIds = projects.map((p) => p.id);
  let taskRows = [];
  if (projectIds.length > 0) {
    const { data } = await supabase
      .from("tasks")
      .select("project_id, status")
      .in("project_id", projectIds);
    taskRows = data || [];
  }

  const enrichedProjects = projects.map((project) => {
    const pTasks = taskRows.filter((t) => t.project_id === project.id);
    const doneCount = pTasks.filter((t) => t.status === "done").length;
    const progressPct =
      pTasks.length > 0 ? Math.round((doneCount / pTasks.length) * 100) : 0;
    return {
      ...project,
      totalTasks: pTasks.length,
      progressPct,
    };
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#191B23] sm:text-3xl">
            My Projects
          </h1>
          <p className="mt-1 text-sm text-[#717784]">
            Manage the projects you create and collaborate on.
          </p>
        </div>

        <Link
          href="/projects/new"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#7F5AF0] px-4 text-sm font-semibold text-white hover:bg-[#6B46E5] self-start"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Create New Project</span>
        </Link>
      </div>

      <MyProjectsTabs projects={enrichedProjects} />
    </div>
  );
}
