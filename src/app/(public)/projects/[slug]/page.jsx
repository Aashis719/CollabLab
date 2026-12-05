import { Suspense } from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { getProjectBySlug } from "@/lib/services/projects";
import ServerNavbar from "@/components/layout/ServerNavbar";
import Footer from "@/components/layout/Footer";
import AppShell from "@/components/layout/AppShell";
import ProjectDetailView from "@/components/projects/ProjectDetailView";
import Card from "@/components/ui/Card";
import Skeleton from "@/components/ui/Skeleton";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  return {
    title: `Project — ${String(slug || "").replace(/-/g, " ")}`,
  };
}

async function ProjectDetailContent({ params }) {
  const { slug } = await params;
  const supabase = await createClient();
  const user = await getCurrentUser();

  let userProfile = null;
  let unreadNotifications = 0;

  if (user) {
    const [profileRes, notifRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("username, full_name, avatar_url, headline")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("is_read", false),
    ]);
    userProfile = profileRes.data || null;
    unreadNotifications = notifRes.count || 0;
  }

  const bundle = await getProjectBySlug(supabase, slug);

  const renderPage = (body) => {
    if (user) {
      return (
        <AppShell
          user={user}
          profile={userProfile}
          unreadNotifications={unreadNotifications}
        >
          {body}
        </AppShell>
      );
    }
    return (
      <div className="flex min-h-screen flex-col bg-[#F8F9FC]">
        <ServerNavbar />
        <main className="flex-1">
          <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">{body}</div>
        </main>
        <Footer />
      </div>
    );
  };

  if (!bundle) {
    return renderPage(
      <Card className="mx-auto max-w-lg py-12 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#F8F9FC] border border-[#E8E9EF] text-[#717784]">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-[#191B23]">Project unavailable</h1>
        <p className="mt-2 text-sm text-[#717784]">
          This project does not exist or is set to private.
        </p>
        <div className="mt-6">
          <Link
            href="/discover"
            className="inline-flex h-10 items-center rounded-lg bg-[#7F5AF0] px-4 text-sm font-medium text-white hover:bg-[#6B46E5]"
          >
            Back to Discover
          </Link>
        </div>
      </Card>
    );
  }

  const { project, roles, members } = bundle;
  const isOwner = Boolean(user && user.id === project.owner_id);
  const isMember = Boolean(user && members.some((m) => m.user_id === user.id));

  let isSaved = false;
  let pendingRequest = null;
  let pendingOwnerCount = 0;

  if (user) {
    const savedRes = await supabase
      .from("saved_projects")
      .select("project_id")
      .eq("user_id", user.id)
      .eq("project_id", project.id)
      .maybeSingle();
    isSaved = Boolean(savedRes.data);

    if (isOwner) {
      const { count } = await supabase
        .from("join_requests")
        .select("id", { count: "exact", head: true })
        .eq("project_id", project.id)
        .eq("status", "pending");
      pendingOwnerCount = count || 0;
    } else if (!isMember) {
     const { data: myPending } = await supabase
  .from("join_requests")
  .select(`
    id,
    project_role_id,
    created_at,
    role:project_roles(title)
  `)
  .eq("project_id", project.id)
  .eq("applicant_id", user.id)
  .eq("status", "pending")
  .order("created_at", { ascending: false })
  .limit(1)
  .maybeSingle();

if (myPending) {
  pendingRequest = {
    id: myPending.id,
    created_at: myPending.created_at,
    roleTitle: myPending.role?.title || "",
  };
}
    }
  }

  return renderPage(
    <ProjectDetailView
      project={project}
      roles={roles}
      members={members}
      userId={user?.id || null}
      isOwner={isOwner}
      isMember={isMember}
      isSaved={isSaved}
      pendingRequest={pendingRequest}
      pendingOwnerCount={pendingOwnerCount}
    />
  );
}

function ProjectDetailSkeleton() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <Skeleton className="h-56 w-full mb-6" />
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-72 w-full lg:col-span-2" />
        <Skeleton className="h-72 w-full" />
      </div>
    </div>
  );
}

export default function ProjectDetailPage({ params }) {
  return (
    <Suspense fallback={<ProjectDetailSkeleton />}>
      <ProjectDetailContent params={params} />
    </Suspense>
  );
}
