import { redirect } from "next/navigation";
import { Rocket } from "lucide-react";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import ProjectForm from "@/components/projects/ProjectForm";

export const metadata = {
  title: "Create a New Project",
};

export default async function CreateProjectPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/projects/new");
  }

  const supabase = await createClient();
  const { data: skillsCatalog } = await supabase
    .from("skills")
    .select("id, name, category")
    .order("name", { ascending: true });

  return (
    <div className="mx-auto max-w-4xl lg:max-h-[calc(100vh-7.5rem)] lg:overflow-y-auto lg:pr-2">
      <div className="mb-6 flex items-center gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#8B5CF6] to-[#6B46E5] text-white shadow-sm">
          <Rocket className="h-6 w-6" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#191B23]">
            Create a New Project
          </h1>
          <p className="mt-0.5 text-sm text-[#717784]">
            Share your idea and invite other students to collaborate.
          </p>
        </div>
      </div>

      <ProjectForm
        mode="create"
        userId={user.id}
        skillsCatalog={skillsCatalog || []}
      />
    </div>
  );
}
