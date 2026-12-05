import Link from "next/link";
import { redirect } from "next/navigation";
import { Pencil, ShieldAlert } from "lucide-react";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { getProjectBySlug } from "@/lib/services/projects";
import ProjectForm from "@/components/projects/ProjectForm";
import Card from "@/components/ui/Card";

export const metadata = {
  title: "Edit Project",
};

export default async function EditProjectPage({ params }) {
  const { slug } = await params;
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=/projects/${slug}/edit`);
  }

  const supabase = await createClient();
  const [projectBundle, skillsRes] = await Promise.all([
    getProjectBySlug(supabase, slug),
    supabase.from("skills").select("id, name, category").order("name", { ascending: true }),
  ]);

  if (!projectBundle || projectBundle.project.owner_id !== user.id) {
    return (
      <Card className="mx-auto max-w-lg py-12 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#FEE2E2] text-[#DC2626]">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-[#191B23]">Access denied</h1>
        <p className="mt-2 text-sm text-[#717784]">
          This project does not exist or you are not the project owner.
        </p>
        <div className="mt-6">
          <Link
            href="/projects"
            className="inline-flex h-10 items-center rounded-lg bg-[#7F5AF0] px-4 text-sm font-medium text-white hover:bg-[#6B46E5]"
          >
            Back to My Projects
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-4xl lg:max-h-[calc(100vh-7.5rem)] lg:overflow-y-auto lg:pr-2">
      <div className="mb-6 flex items-center gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#8B5CF6] to-[#6B46E5] text-white shadow-sm">
          <Pencil className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#191B23]">
            Edit Project: {projectBundle.project.title}
          </h1>
          <p className="mt-0.5 text-sm text-[#717784]">
            Update project details, team configuration, timeline, and links.
          </p>
        </div>
      </div>

      <ProjectForm
        mode="edit"
        userId={user.id}
        initialProject={projectBundle.project}
        initialRoles={projectBundle.roles}
        skillsCatalog={skillsRes.data || []}
      />
    </div>
  );
}
