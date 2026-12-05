import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Code2,
  Compass,
  FolderKanban,
  Plus,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { listPublicProjects } from "@/lib/services/projects";
import { recommendProjects } from "@/lib/algorithms/projectRecommendation";
import ServerNavbar from "@/components/layout/ServerNavbar";
import Footer from "@/components/layout/Footer";
import AppShell from "@/components/layout/AppShell";
import DiscoverFilters from "@/components/projects/DiscoverFilters";
import ProjectCard from "@/components/projects/ProjectCard";
import EmptyState from "@/components/ui/EmptyState";
import Skeleton from "@/components/ui/Skeleton";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";
import Logo from "@/components/shared/Logo";

export const metadata = {
  title: "Discover Projects",
};

const PAGE_SIZE = 12;

function computeProfileCompletion(profile, skillCount) {
  if (!profile) return 0;
  const checks = [
    Boolean(profile.full_name),
    Boolean(profile.username),
    Boolean(profile.avatar_url),
    Boolean(profile.headline),
    Boolean(profile.bio),
    Boolean(profile.location),
    Boolean(profile.github_url || profile.portfolio_url || profile.website_url),
    skillCount >= 3,
  ];
  const passed = checks.filter(Boolean).length;
  return Math.round((passed / checks.length) * 100);
}

async function DiscoverContent({ searchParams }) {
  const params = await searchParams;
  const query = typeof params?.q === "string" ? params.q : "";
  const category = typeof params?.category === "string" ? params.category : "all";
  const skillId = typeof params?.skill === "string" ? params.skill : "";
  const status = typeof params?.status === "string" ? params.status : "";
  const page = Math.max(Number(params?.page || 1) || 1, 1);

  const supabase = await createClient();
  const user = await getCurrentUser();

  let profile = null;
  let declaredSkills = [];
  let verifiedSkillIds = [];
  let excludedProjectIds = [];
  let savedProjectIds = [];
  let unreadNotifications = 0;

  if (user) {
    const [
      profileRes,
      userSkillsRes,
      expRes,
      membershipsRes,
      savedRes,
      notifRes,
    ] = await Promise.all([
      supabase
        .from("profiles")
        .select(
          "username, full_name, avatar_url, headline, bio, location, github_url, portfolio_url, website_url"
        )
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("profile_skills")
        .select("skill_id, proficiency, skills(id, name, category)")
        .eq("profile_id", user.id),
      supabase
        .from("member_experiences")
        .select("experience_skills(skill_id)")
        .eq("user_id", user.id),
      supabase
        .from("project_members")
        .select("project_id")
        .eq("user_id", user.id)
        .eq("status", "active"),
      supabase.from("saved_projects").select("project_id").eq("user_id", user.id),
      supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("is_read", false),
    ]);

    profile = profileRes.data || null;
    declaredSkills = (userSkillsRes.data || []).map((r) => ({
      skill_id: r.skill_id,
      proficiency: r.proficiency,
      name: r.skills?.name || "",
      category: r.skills?.category || "",
    }));
    verifiedSkillIds = (expRes.data || [])
      .flatMap((e) => e.experience_skills || [])
      .map((es) => es.skill_id)
      .filter(Boolean);
    excludedProjectIds = (membershipsRes.data || []).map((m) => m.project_id);
    savedProjectIds = (savedRes.data || []).map((r) => r.project_id);
    unreadNotifications = notifRes.count || 0;
  }

  const [projectsRes, allPublicForRecRes, skillsRes] = await Promise.all([
    listPublicProjects(supabase, {
      query,
      category,
      skillId,
      status,
      page,
      pageSize: PAGE_SIZE,
    }),
    user
      ? listPublicProjects(supabase, { pageSize: 40 })
      : Promise.resolve({ projects: [] }),
    supabase.from("skills").select("id, name, category").order("name", { ascending: true }),
  ]);

  const { projects, total } = projectsRes;
  const totalPages = Math.max(Math.ceil(total / PAGE_SIZE), 1);
  const savedSet = new Set(savedProjectIds);
  const completionPct = computeProfileCompletion(profile, declaredSkills.length);
  const ringCircumference = 2 * Math.PI * 36;
  const ringOffset = ringCircumference * (1 - completionPct / 100);

  const recommendedProjects = user
    ? recommendProjects(
        {
          userId: user.id,
          profile,
          declaredSkills,
          verifiedSkillIds,
          excludedProjectIds,
        },
        allPublicForRecRes.projects || []
      ).slice(0, 3)
    : [];

  const projectsWithDeadlines = projects
    .filter((p) => p.target_completion_date)
    .slice(0, 3);

  function buildPageHref(nextPage) {
    const qs = new URLSearchParams();
    if (query) qs.set("q", query);
    if (category && category !== "all") qs.set("category", category);
    if (skillId) qs.set("skill", skillId);
    if (status) qs.set("status", status);
    if (nextPage > 1) qs.set("page", String(nextPage));
    const str = qs.toString();
    return str ? `/discover?${str}` : "/discover";
  }

  const mainSection = (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#191B23] sm:text-3xl">
            Discover Projects
          </h1>
          <p className="mt-1 text-sm text-[#717784]">
            Find interesting projects, explore new ideas, and collaborate with peers.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/discover/connections"
            className="inline-flex h-10 items-center rounded-lg border border-[#E8E9EF] bg-white px-4 text-sm font-medium text-[#191B23] hover:bg-[#F8F9FC]"
          >
            Discover Connections
          </Link>
          {user && (
            <Link
              href="/projects/new"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#7F5AF0] px-4 text-sm font-medium text-white hover:bg-[#6B46E5]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create Project</span>
            </Link>
          )}
        </div>
      </div>

      {/* {user && (
        <div className="flex flex-col gap-4 rounded-2xl border border-[#E9E5FF] bg-gradient-to-r from-[#F4F1FF] via-white to-[#EBE5FF] px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-base font-bold text-[#191B23]">
              Welcome back, {profile?.full_name?.split(/\s+/)[0] || "Collaborator"}.
            </p>
            <p className="mt-0.5 text-sm text-[#717784]">
              Explore public projects matched to your skills, interests, and bio.
            </p>
          </div>
          <div className="hidden sm:flex items-center rounded-xl border border-[#E8E9EF] bg-white px-4 py-2.5 shadow-2xs">
            <Logo height={24} />
          </div>
        </div>
      )} */}

      <div className={user ? "grid gap-6 xl:grid-cols-12" : "flex flex-col gap-6"}>
        <div className={user ? "flex flex-col gap-6 xl:col-span-9" : "flex flex-col gap-6"}>
          <DiscoverFilters
            initialQuery={query}
            initialCategory={category}
            initialSkillId={skillId}
            initialStatus={status}
            skillsCatalog={skillsRes.data || []}
          />

          {/* Algorithm 2: Recommended for You */}
          {user && !query && category === "all" && !skillId && !status && (
            <section>
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#7F5AF0]" aria-hidden="true" />
                  <h2 className="text-base font-bold text-[#191B23]">
                    Recommended for You
                  </h2>
                </div>
                {/* <span className="text-[11px] text-[#717784]">
                  50% Skills · 30% Interests · 20% Bio
                </span> */}
              </div>

              {recommendedProjects.length === 0 ? (
                <EmptyState
                  icon={Sparkles}
                  title="No new project recommendations yet"
                  description="As new public projects open that you haven't joined yet, your top matches will appear here."
                  action={
                    <Link
                      href="/profile/edit"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E8E9EF] bg-white px-4 text-xs font-semibold text-[#191B23] hover:border-[#7F5AF0]"
                    >
                      <span>Refine Skills &amp; Bio</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  }
                />
              ) : (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {recommendedProjects.map((project) => (
                    <ProjectCard
                      key={`rec-${project.id}`}
                      project={project}
                      currentUserId={user.id}
                      isSaved={savedSet.has(project.id)}
                      badgeOverride={`${project.matchScore}% match`}
                      primaryVariant="solid"
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* All Projects */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FolderKanban className="h-4 w-4 text-[#7F5AF0]" aria-hidden="true" />
                <h2 className="text-base font-bold text-[#191B23]">All Projects</h2>
              </div>
              <span className="text-xs text-[#717784]">
                {total} public {total === 1 ? "project" : "projects"}
              </span>
            </div>

            {projects.length === 0 ? (
              <EmptyState
                icon={Compass}
                title="No matching public projects"
                description="No public projects match your filters yet. Adjust your search or launch the first project."
                action={
                  <Link
                    href={user ? "/projects/new" : "/register"}
                    className="inline-flex h-10 items-center rounded-lg bg-[#7F5AF0] px-4 text-sm font-medium text-white hover:bg-[#6B46E5]"
                  >
                    {user ? "Create a Project" : "Get Started"}
                  </Link>
                }
              />
            ) : (
              <>
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {projects.map((project) => (
                    <ProjectCard
                      key={project.id}
                      project={project}
                      currentUserId={user?.id || null}
                      isSaved={savedSet.has(project.id)}
                      primaryVariant="solid"
                    />
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="mt-6 flex items-center justify-between border-t border-[#E8E9EF] pt-4">
                    <span className="text-xs text-[#717784]">
                      Page {page} of {totalPages}
                    </span>
                    <div className="flex items-center gap-2">
                      {page > 1 && (
                        <Link
                          href={buildPageHref(page - 1)}
                          className="rounded-lg border border-[#E8E9EF] bg-white px-3 py-1.5 text-xs font-medium text-[#191B23] hover:bg-[#F8F9FC]"
                        >
                          Previous
                        </Link>
                      )}
                      {page < totalPages && (
                        <Link
                          href={buildPageHref(page + 1)}
                          className="rounded-lg border border-[#E8E9EF] bg-white px-3 py-1.5 text-xs font-medium text-[#191B23] hover:bg-[#F8F9FC]"
                        >
                          Next
                        </Link>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </div>

        {/* Right Rail */}
        {user && (
          <div className="flex flex-col gap-5 xl:col-span-3">
            <Card className="rounded-2xl text-center">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#191B23]">
                <ShieldCheck className="h-4 w-4 text-[#7F5AF0]" aria-hidden="true" />
                <span>Your Profile</span>
              </div>

              <div className="relative mx-auto my-4 flex h-24 w-24 items-center justify-center">
                <svg className="h-24 w-24 -rotate-90" viewBox="0 0 84 84">
                  <circle
                    cx="42"
                    cy="42"
                    r="36"
                    fill="none"
                    stroke="#E8E9EF"
                    strokeWidth="7"
                  />
                  <circle
                    cx="42"
                    cy="42"
                    r="36"
                    fill="none"
                    stroke="#7F5AF0"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
                <span className="absolute text-lg font-bold text-[#191B23]">
                  {completionPct}%
                </span>
              </div>

              <p className="text-xs leading-relaxed text-[#717784]">
                {completionPct === 100
                  ? "Your profile is complete and ready for collaboration."
                  : "Complete your profile to get better project recommendations."}
              </p>

              <Link
                href="/profile/edit"
                className="mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#7F5AF0] px-3 text-xs font-semibold text-white hover:bg-[#6B46E5]"
              >
                <span>{completionPct === 100 ? "Edit Profile" : "Complete Profile"}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Card>

            <Card className="rounded-2xl">
              <div className="flex items-center justify-between border-b border-[#E8E9EF] pb-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#191B23]">
                  <Code2 className="h-4 w-4 text-[#7F5AF0]" aria-hidden="true" />
                  <span>Your Skills</span>
                </div>
                <Link
                  href="/profile/edit"
                  className="text-xs font-medium text-[#7F5AF0] hover:underline"
                >
                  Edit
                </Link>
              </div>

              {declaredSkills.length === 0 ? (
                <p className="mt-3 text-xs text-[#717784]">
                  No self-declared skills added yet.
                </p>
              ) : (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {declaredSkills.slice(0, 6).map((sk) => (
                    <Badge key={sk.skill_id} variant="primary">
                      {sk.name}
                    </Badge>
                  ))}
                  {declaredSkills.length > 6 && (
                    <Badge variant="neutral">+{declaredSkills.length - 6} more</Badge>
                  )}
                </div>
              )}
            </Card>

            <Card className="rounded-2xl">
              <div className="flex items-center gap-2 border-b border-[#E8E9EF] pb-3 text-sm font-semibold text-[#191B23]">
                <Calendar className="h-4 w-4 text-[#7F5AF0]" aria-hidden="true" />
                <span>Target Dates</span>
              </div>

              {projectsWithDeadlines.length === 0 ? (
                <p className="mt-3 text-xs text-[#717784]">
                  No upcoming project target dates listed.
                </p>
              ) : (
                <div className="mt-3 flex flex-col gap-2.5">
                  {projectsWithDeadlines.map((p) => (
                    <Link
                      key={p.id}
                      href={`/projects/${p.slug}`}
                      className="block rounded-lg border border-[#E8E9EF] bg-[#F8F9FC] p-2.5 hover:border-[#7F5AF0]/40"
                    >
                      <p className="truncate text-xs font-semibold text-[#191B23]">
                        {p.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#717784]">
                        Target:{" "}
                        {new Date(p.target_completion_date).toLocaleDateString()}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}
      </div>
    </div>
  );

  if (user) {
    return (
      <AppShell
        user={user}
        profile={profile}
        unreadNotifications={unreadNotifications}
      >
        {mainSection}
      </AppShell>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F9FC]">
      <ServerNavbar />
      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          {mainSection}
        </div>
      </main>
      <Footer />
    </div>
  );
}

function DiscoverSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Skeleton className="h-9 w-56 mb-4" />
      <Skeleton className="h-28 w-full mb-6" />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    </div>
  );
}

export default function DiscoverPage({ searchParams }) {
  return (
    <Suspense fallback={<DiscoverSkeleton />}>
      <DiscoverContent searchParams={searchParams} />
    </Suspense>
  );
}
