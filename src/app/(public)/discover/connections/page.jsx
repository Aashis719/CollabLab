import { Suspense } from "react";
import Link from "next/link";
import { ExternalLink, FolderKanban, Users } from "lucide-react";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import ServerNavbar from "@/components/layout/ServerNavbar";
import Footer from "@/components/layout/Footer";
import AppShell from "@/components/layout/AppShell";
import DiscoverConnectionsFilters from "@/components/connections/DiscoverConnectionsFilters";
import ConnectButton from "@/components/connections/ConnectButton";
import Avatar from "@/components/ui/Avatar";
import EmptyState from "@/components/ui/EmptyState";
import Skeleton from "@/components/ui/Skeleton";

export const metadata = {
  title: "Discover Connections",
};

const PAGE_SIZE = 9;

async function DiscoverConnectionsContent({ searchParams }) {
  const params = await searchParams;
  const query = typeof params?.q === "string" ? params.q.trim() : "";
  const skillId = typeof params?.skill === "string" ? params.skill : "";
  const sort = params?.sort === "name" ? "name" : "newest";
  const page = Math.max(Number(params?.page || 1) || 1, 1);

  const supabase = await createClient();
  const user = await getCurrentUser();

  let currentUserProfile = null;
  let unreadNotifications = 0;
  let userConnections = [];

  if (user) {
    const [profileRes, notifRes, connRes] = await Promise.all([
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
      supabase
        .from("connections")
        .select("id, requester_id, addressee_id, status")
        .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`)
        .in("status", ["pending", "accepted"]),
    ]);

    currentUserProfile = profileRes.data || null;
    unreadNotifications = notifRes.count || 0;
    userConnections = connRes.data || [];
  }

  let profilesQuery = supabase
    .from("profiles")
    .select(
      `
      id,
      username,
      full_name,
      avatar_url,
      headline,
      bio,
      created_at,
      profile_skills (
        skill_id,
        skills (
          id,
          name
        )
      ),
      project_members (
        status,
        projects (
          id,
          title,
          slug,
          visibility
        )
      )
    `
    )
    .eq("visibility", "public")
    .order(sort === "name" ? "full_name" : "created_at", {
      ascending: sort === "name",
    });

  if (user) {
    profilesQuery = profilesQuery.neq("id", user.id);
  }

  if (query) {
    const safePattern = `%${query.replace(/[%_]/g, "")}%`;
    profilesQuery = profilesQuery.or(
      `full_name.ilike.${safePattern},username.ilike.${safePattern},headline.ilike.${safePattern}`
    );
  }

  const [profilesRes, skillsRes] = await Promise.all([
    profilesQuery,
    supabase.from("skills").select("id, name").order("name", { ascending: true }),
  ]);

  let members = (profilesRes.data || []).map((p) => ({
    ...p,
    skills: (p.profile_skills || []).map((ps) => ps.skills).filter(Boolean),
    recentProjects: (p.project_members || [])
      .filter((pm) => pm.status === "active" && pm.projects?.visibility === "public")
      .map((pm) => pm.projects)
      .slice(0, 2),
  }));

  if (skillId) {
    members = members.filter((m) => m.skills.some((s) => s.id === skillId));
  }

  const total = members.length;
  const totalPages = Math.max(Math.ceil(total / PAGE_SIZE), 1);
  const startIdx = Math.max((page - 1) * PAGE_SIZE, 0);
  const pagedMembers = members.slice(startIdx, startIdx + PAGE_SIZE);

  const connectionMap = new Map();
  if (user) {
    userConnections.forEach((conn) => {
      const otherId =
        conn.requester_id === user.id ? conn.addressee_id : conn.requester_id;
      connectionMap.set(otherId, {
  id: conn.id,
  status: conn.status,
  isIncoming: conn.addressee_id === user.id,
});
    });
  }

  function buildPageHref(nextPage) {
    const qs = new URLSearchParams();
    if (query) qs.set("q", query);
    if (skillId) qs.set("skill", skillId);
    if (sort !== "newest") qs.set("sort", sort);
    if (nextPage > 1) qs.set("page", String(nextPage));
    const str = qs.toString();
    return str ? `/discover/connections?${str}` : "/discover/connections";
  }

  const content = (
    <div className="flex flex-col gap-6">
      {/* Header Banner (Image 3 style) */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#E9E5FF] bg-gradient-to-r from-white via-[#FAF8FF] to-[#EDE8FF] px-6 py-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#191B23] sm:text-3xl">
            Discover Connections
          </h1>
          <p className="mt-1 text-sm text-[#717784]">
            Explore member profiles, self-declared skills, and collaborative projects.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/discover"
            className="inline-flex h-10 items-center rounded-lg border border-[#E8E9EF] bg-white px-4 text-sm font-medium text-[#191B23] hover:bg-[#F8F9FC]"
          >
            Discover Projects
          </Link>
          {user && (
            <Link
              href="/connections"
              className="inline-flex h-10 items-center rounded-lg bg-[#7F5AF0] px-4 text-sm font-medium text-white hover:bg-[#6B46E5]"
            >
              My Connections
            </Link>
          )}
        </div>
      </div>

      <DiscoverConnectionsFilters
        initialQuery={query}
        initialSkillId={skillId}
        initialSort={sort}
        skillsCatalog={skillsRes.data || []}
      />

      {pagedMembers.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No public profiles found"
          description="As more members join CollabLab and set their profiles to public, they will appear here to connect and collaborate."
          action={
            user ? (
              <Link
                href="/profile/edit"
                className="inline-flex h-10 items-center rounded-lg bg-[#7F5AF0] px-4 text-sm font-medium text-white hover:bg-[#6B46E5]"
              >
                Review Your Profile
              </Link>
            ) : (
              <Link
                href="/register"
                className="inline-flex h-10 items-center rounded-lg bg-[#7F5AF0] px-4 text-sm font-medium text-white hover:bg-[#6B46E5]"
              >
                Create Account
              </Link>
            )
          }
        />
      ) : (
        <>
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {pagedMembers.map((member) => {
              const connInfo = connectionMap.get(member.id);
              const visibleSkills = member.skills.slice(0, 4);

              return (
                <div
                  key={member.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#E8E9EF] bg-white p-5 shadow-2xs transition-shadow hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar
                          src={member.avatar_url}
                          name={member.full_name}
                          size="lg"
                          className="h-14 w-14 text-base"
                        />
                        <div className="min-w-0">
                          <h2 className="truncate text-base font-semibold text-[#191B23]">
                            {member.full_name}
                          </h2>
                          <p className="truncate font-mono text-xs text-[#717784]">
                            @{member.username}
                          </p>
                        </div>
                      </div>
                      <span
                        title="Public profile"
                        className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-[#16A34A]"
                      />
                    </div>

                    <p className="mt-3 text-xs leading-relaxed text-[#717784] line-clamp-2 min-h-[34px]">
                      {member.headline ||
                        member.bio ||
                        "Available for collaborative projects on CollabLab."}
                    </p>

                    {visibleSkills.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {visibleSkills.map((sk) => (
                          <span
                            key={sk.id}
                            className="rounded-md bg-[#E9E5FF]/60 px-2 py-0.5 text-[11px] font-medium text-[#6B46E5]"
                          >
                            {sk.name}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-4 border-t border-[#E8E9EF] pt-3">
                      <p className="text-[11px] font-semibold text-[#191B23]">
                        Recent Projects:
                      </p>
                      {member.recentProjects.length === 0 ? (
                        <p className="mt-1 text-xs text-[#717784]">
                          No public projects joined yet
                        </p>
                      ) : (
                        <div className="mt-1 flex flex-col gap-1">
                          {member.recentProjects.map((proj) => (
                            <Link
                              key={proj.id}
                              href={`/projects/${proj.slug}`}
                              className="inline-flex items-center gap-1.5 truncate text-xs font-medium text-[#717784] hover:text-[#7F5AF0]"
                            >
                              <FolderKanban
                                className="h-3.5 w-3.5 shrink-0 text-[#7F5AF0]"
                                aria-hidden="true"
                              />
                              <span className="truncate">{proj.title}</span>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2 pt-2">
                    <Link
                      href={`/profile/${member.username}`}
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#E8E9EF] bg-white px-3 text-xs font-semibold text-[#191B23] hover:border-[#7F5AF0] hover:text-[#7F5AF0]"
                    >
                      <span>View Profile</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>

                    {user ? (
                   <ConnectButton
  targetUserId={member.id}
  currentUserId={user.id}
  initialStatus={connInfo?.status || null}
  isIncoming={connInfo?.isIncoming || false}
  connectionId={connInfo?.id || null}
/>
                    ) : (
                      <Link
                        href={`/login?next=/discover/connections`}
                        className="inline-flex h-9 flex-1 items-center justify-center rounded-lg bg-[#7F5AF0] px-3 text-xs font-semibold text-white hover:bg-[#6B46E5]"
                      >
                        Connect
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col items-center justify-between gap-3 border-t border-[#E8E9EF] pt-4 sm:flex-row">
            <div className="flex items-center gap-2">
              {page > 1 && (
                <Link
                  href={buildPageHref(page - 1)}
                  className="rounded-lg border border-[#E8E9EF] bg-white px-3 py-1.5 text-xs font-medium text-[#191B23] hover:bg-[#F8F9FC]"
                >
                  Previous
                </Link>
              )}
              <span className="rounded-lg bg-[#7F5AF0] px-3 py-1.5 text-xs font-semibold text-white">
                {page}
              </span>
              {page < totalPages && (
                <Link
                  href={buildPageHref(page + 1)}
                  className="rounded-lg border border-[#E8E9EF] bg-white px-3 py-1.5 text-xs font-medium text-[#191B23] hover:bg-[#F8F9FC]"
                >
                  Next
                </Link>
              )}
            </div>
            <p className="text-xs text-[#717784]">
              Showing {startIdx + 1}–{Math.min(startIdx + pagedMembers.length, total)} of{" "}
              {total} public members
            </p>
          </div>
        </>
      )}
    </div>
  );

  if (user) {
    return (
      <AppShell
        user={user}
        profile={currentUserProfile}
        unreadNotifications={unreadNotifications}
      >
        {content}
      </AppShell>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F9FC]">
      <ServerNavbar />
      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{content}</div>
      </main>
      <Footer />
    </div>
  );
}

function ConnectionsSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Skeleton className="h-28 w-full mb-6" />
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    </div>
  );
}

export default function DiscoverConnectionsPage({ searchParams }) {
  return (
    <Suspense fallback={<ConnectionsSkeleton />}>
      <DiscoverConnectionsContent searchParams={searchParams} />
    </Suspense>
  );
}
