import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { getOwnerRecruitmentBundle } from "@/lib/services/recruitment";
import OwnerApplicationsQueue from "@/components/recruitment/OwnerApplicationsQueue";
import Card from "@/components/ui/Card";

export const metadata = {
  title: "Project Applications",
};

export default async function OwnerApplicationsPage({ params }) {
  const { slug } = await params;
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=/projects/${slug}/workspace/applications`);
  }

  const supabase = await createClient();
  const bundle = await getOwnerRecruitmentBundle(supabase, slug, user.id);

  if (!bundle) {
    return (
      <Card className="mx-auto max-w-lg py-12 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#FEE2E2] text-[#DC2626]">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-[#191B23]">Access denied</h1>
        <p className="mt-2 text-sm text-[#717784]">
          Only the project owner can view and review candidate applications and private CVs.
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
    <div className="flex flex-col gap-6">
      <div>
        <Link
          href={`/projects/${bundle.project.slug}/workspace`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#717784] hover:text-[#191B23]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to {bundle.project.title} Workspace</span>
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-[#191B23]">
          Applications — {bundle.project.title}
        </h1>
        <p className="mt-1 text-sm text-[#717784]">
          Review applicant cover letters, download private CVs, and approve or reject candidates.
        </p>
      </div>

      <OwnerApplicationsQueue
        project={bundle.project}
        initialRoles={bundle.roles}
        initialRequests={bundle.requests}
      />
    </div>
  );
}
