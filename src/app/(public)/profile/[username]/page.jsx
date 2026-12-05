import { Suspense } from "react";
import Link from "next/link";
import {
  Activity,
  Award,
  BadgeCheck,
  Briefcase,
  Calendar,
  ChevronRight,
  Code2,
  FolderKanban,
  Globe,
  Home,
  Lock,
  MapPin,
  Pencil,
  Zap,
} from "lucide-react";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { getPublicProfileByUsername } from "@/lib/services/profiles";
import ServerNavbar from "@/components/layout/ServerNavbar";
import Footer from "@/components/layout/Footer";
import AppShell from "@/components/layout/AppShell";
import ProfileSocialActions from "@/components/profile/ProfileSocialActions";
import ProfileProjectsGrid from "@/components/profile/ProfileProjectsGrid";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";
import Avatar from "@/components/ui/Avatar";
import EmptyState from "@/components/ui/EmptyState";
import Skeleton from "@/components/ui/Skeleton";

export async function generateMetadata({ params }) {
  const { username } = await params;
  return {
    title: `@${String(username || "").toLowerCase()}`,
  };
}

function formatDate(dateString) {
  if (!dateString) return "";
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      year: "numeric",
    }).format(new Date(dateString));
  } catch {
    return "";
  }
}

function cleanDisplayHost(url) {
  try {
    const u = new URL(url);
    return `${u.hostname.replace(/^www\./, "")}${u.pathname === "/" ? "" : u.pathname}`;
  } catch {
    return url;
  }
}

async function PublicProfileContent({ params }) {
  const { username } = await params;
  const supabase = await createClient();
  const viewer = await getCurrentUser();

  let viewerProfile = null;
  let unreadNotifications = 0;

  if (viewer) {
    const [vpRes, notifRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("username, full_name, avatar_url, headline")
        .eq("id", viewer.id)
        .maybeSingle(),
      supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", viewer.id)
        .eq("is_read", false),
    ]);
    viewerProfile = vpRes.data || null;
    unreadNotifications = notifRes.count || 0;
  }

  const data = await getPublicProfileByUsername(supabase, username);

  const wrapLayout = (body) => {
    if (viewer) {
      return (
        <AppShell
          user={viewer}
          profile={viewerProfile}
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

  if (!data) {
    return wrapLayout(
      <Card className="mx-auto max-w-lg py-12 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#F8F9FC] border border-[#E8E9EF] text-[#717784]">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-[#191B23]">Profile unavailable</h1>
        <p className="mt-2 text-sm text-[#717784]">
          This profile does not exist or is set to private.
        </p>
        <div className="mt-6">
          <Link
            href={viewer ? "/dashboard" : "/"}
            className="inline-flex h-10 items-center rounded-lg bg-[#7F5AF0] px-4 text-sm font-medium text-white hover:bg-[#6B46E5]"
          >
            {viewer ? "Back to Dashboard" : "Back to Home"}
          </Link>
        </div>
      </Card>
    );
  }

  const { profile, declaredSkills, verifiedExperiences, projects } = data;
  const isOwner = Boolean(viewer && viewer.id === profile.id);

  let connectionStatus = null;
  let isIncomingConnection = false;
  let connectionId = null;
  let blockedByMe = false;

  if (viewer && !isOwner) {
    const [connRes, blockRes] = await Promise.all([
      supabase
        .from("connections")
        .select("id, requester_id, addressee_id, status")
        .or(
          `and(requester_id.eq.${viewer.id},addressee_id.eq.${profile.id}),and(requester_id.eq.${profile.id},addressee_id.eq.${viewer.id})`
        )
        .in("status", ["pending", "accepted"])
        .maybeSingle(),
      supabase
        .from("user_blocks")
        .select("blocker_id")
        .eq("blocker_id", viewer.id)
        .eq("blocked_id", profile.id)
        .maybeSingle(),
    ]);

    if (connRes.data) {
      connectionId = connRes.data.id;
      connectionStatus = connRes.data.status;
      isIncomingConnection = connRes.data.addressee_id === viewer.id;
    }
    blockedByMe = Boolean(blockRes.data);
  }

  const visibleProjects = projects.filter(
    (p) => p.visibility === "public" || isOwner
  );

  // Build real Profile Activity milestones (respecting public visibility)
  const activityItems = [
    {
      id: "joined",
      title: "Joined CollabLab",
      subtitle: "Started building and collaborating",
      date: profile.created_at,
      href: null,
    },
    ...visibleProjects.slice(0, 6).map((p) => ({
      id: `proj-${p.id}`,
      title:
        p.membership_type === "owner"
          ? `Published ${p.title}`
          : `Joined ${p.title}`,
      subtitle: p.roleTitle,
      date: p.joined_at || p.created_at,
      href: `/projects/${p.slug}`,
    })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date));

  return wrapLayout(
    <div className="flex flex-col gap-5">
      {/* Breadcrumb (matching Design 1) */}
      <nav className="flex items-center gap-1.5 text-xs text-[#717784]">
        <Link
          href={viewer ? "/discover/connections" : "/"}
          className="inline-flex items-center gap-1 hover:text-[#191B23]"
        >
          <Home className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Profile</span>
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="font-semibold text-[#191B23]">{profile.full_name}</span>
      </nav>

      {profile.visibility === "private" && isOwner && (
        <div className="flex flex-col gap-2 rounded-xl border border-[#D97706]/30 bg-[#FEF3C7]/60 px-4 py-3 text-sm text-[#92400E] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Your profile is currently <strong>Private</strong>. Only you can view this page.
            </span>
          </div>
          <Link
            href="/profile/edit"
            className="text-xs font-semibold underline hover:no-underline"
          >
            Change visibility
          </Link>
        </div>
      )}

      {/* Hero Header Card (matching Design 1) */}
    
{/* Hero Header Card */}
<Card
  padding={false}
  className="relative overflow-hidden rounded-2xl border-[#E8E9EF] bg-gradient-to-tr from-white via-white to-[#EDE8FF]/70 p-6 sm:p-7"
>
  <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">

    {/* Profile Information */}
    <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-center sm:text-left">

      <Avatar
        src={profile.avatar_url}
        name={profile.full_name}
        size="lg"
        className="h-24 w-24 text-2xl ring-4 ring-white shadow-sm"
      />

      <div className="flex flex-col items-center sm:items-start">

        {/* Name */}
        <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
          <h1 className="text-2xl font-bold text-[#191B23] sm:text-3xl">
            {profile.full_name}
          </h1>

          {verifiedExperiences.length > 0 && (
            <BadgeCheck
              className="h-5 w-5 text-[#7F5AF0]"
              title="Has verified CollabLab work experience"
              aria-label="Verified experience"
            />
          )}
        </div>

        {/* Username */}
        <p className="font-mono text-sm text-[#717784]">
          @{profile.username}
        </p>

        {/* Heading and Bio */}
        {(profile.headline || profile.bio) && (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#191B23]/85">
            {profile.headline}
            {profile.headline && profile.bio ? " — " : ""}
            {profile.bio}
          </p>
        )}

        {/* Joined, Location and Social Links */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-[#717784] sm:justify-start">

         

          {profile.github_url && (
            <a
              href={profile.github_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[#191B23] hover:text-[#7F5AF0]"
            >
              <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{cleanDisplayHost(profile.github_url)}</span>
            </a>
          )}

          {(profile.portfolio_url || profile.website_url) && (
            <a
              href={profile.portfolio_url || profile.website_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[#191B23] hover:text-[#7F5AF0]"
            >
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {cleanDisplayHost(profile.portfolio_url || profile.website_url)}
              </span>
            </a>
          )}

 {profile.created_at && (
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              Joined {formatDate(profile.created_at)}
            </span>
          )}

          {profile.location && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {profile.location}
            </span>
          )}

        </div>
      </div>
    </div>

    {/* Profile Actions */}
    <div className="flex flex-wrap items-center justify-center gap-2.5 lg:self-center">

      {isOwner ? (
        <Link
          href="/profile/edit"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E8E9EF] bg-white px-4 text-sm font-medium text-[#191B23] hover:border-[#7F5AF0]"
        >
          <Pencil className="h-4 w-4 text-[#7F5AF0]" aria-hidden="true" />
          <span>Edit Profile</span>
        </Link>
      ) : viewer ? (
        <ProfileSocialActions
          targetUserId={profile.id}
          currentUserId={viewer.id}
          initialConnectionStatus={connectionStatus}
          isIncomingConnection={isIncomingConnection}
          initialConnectionId={connectionId}
          initialBlockedByMe={blockedByMe}
        />
      ) : (
        <Link
          href={`/login?next=/profile/${profile.username}`}
          className="inline-flex h-10 items-center rounded-xl bg-[#7F5AF0] px-4 text-sm font-semibold text-white hover:bg-[#6B46E5]"
        >
          Sign in to Connect
        </Link>
      )}
    </div>
  </div>
</Card>


      {/* Skills Horizontal Pill Card (matching Design 1) */}
      <Card className="rounded-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-[#7F5AF0]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#191B23]">Skills</h2>
          </div>
          {isOwner && (
            <Link
              href="/profile/edit"
              className="text-xs font-semibold text-[#7F5AF0] hover:underline"
            >
              Manage Skills
            </Link>
          )}
        </div>

        {declaredSkills.length === 0 ? (
          <p className="mt-3 text-xs text-[#717784]">
            No declared skills added yet.
          </p>
        ) : (
          <div className="mt-3.5 flex flex-wrap gap-2">
            {declaredSkills.map((skill) => (
              <span
                key={skill.skill_id}
                title={`${skill.category} · ${skill.proficiency}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8E9EF] bg-[#E9E5FF]/50 px-3 py-1 text-xs font-medium text-[#6B46E5]"
              >
                <span>{skill.name}</span>
                <span className="text-[10px] text-[#717784] capitalize">
                  · {skill.proficiency}
                </span>
              </span>
            ))}
          </div>
        )}
      </Card>

      {/* Experience Card (Project-level collaboration experience, no internal task completions) */}
      <Card className="rounded-2xl">
        <div className="flex items-center justify-between border-b border-[#E8E9EF] pb-3.5">
          <div className="flex items-center gap-2.5">
            <Briefcase className="h-4 w-4 text-[#7F5AF0]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#191B23] uppercase">Experience</h2>
          </div>
          <span className="text-xs text-[#717784]">
            {visibleProjects.length}{" "}
            {visibleProjects.length === 1 ? "project" : "projects"}
          </span>
        </div>

        {visibleProjects.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              icon={Award}
              title="No project experience yet"
              description="Collaboration experience appears here when you create or join projects."
            />
          </div>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {visibleProjects.map((proj) => (
              <Link
                key={proj.id}
                href={`/projects/${proj.slug}`}
                className="group flex items-start gap-3.5 rounded-xl border border-[#E8E9EF] bg-white p-4 shadow-2xs transition-all hover:border-[#7F5AF0]/50 hover:shadow-xs"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E9E5FF] text-[#7F5AF0] transition-colors group-hover:bg-[#7F5AF0] group-hover:text-white">
                  <FolderKanban className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <h3 className="truncate text-sm font-semibold text-[#191B23] group-hover:text-[#6B46E5]">
                        {proj.roleTitle}
                      </h3>
                      <span className="rounded-full bg-[#F4F5F9] px-2 py-0.5 text-[10px] font-medium text-[#717784]">
                        {proj.membership_type === "owner" ? "Owner" : "Contributor"}
                      </span>
                    </div>
                    <span className="shrink-0 text-[11px] font-medium text-[#717784]">
                      {formatDate(proj.joined_at || proj.created_at)}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs font-medium text-[#6B46E5]">
                    {proj.title}
                    {proj.category ? (
                      <span className="font-normal text-[#717784]">
                        {" "}
                        · {proj.category}
                      </span>
                    ) : null}
                  </p>
                  {proj.short_description && (
                    <p className="mt-1.5 text-xs leading-relaxed text-[#717784] line-clamp-2">
                      {proj.short_description}
                    </p>
                  )}
                  {proj.skills?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {proj.skills.map((sk) => (
                        <span
                          key={sk.id}
                          className="rounded-md bg-[#F8F9FC] border border-[#E8E9EF] px-2 py-0.5 text-[10px] font-medium text-[#191B23]"
                        >
                          {sk.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>

      {/* Bottom 2-Column Row: Projects (left) + Profile Activity (right) */}
      <div className="grid gap-5 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <ProfileProjectsGrid projects={visibleProjects} />
        </div>

        <Card className="rounded-2xl xl:col-span-4 h-fit">
          <div className="flex items-center gap-2 border-b border-[#E8E9EF] pb-3.5">
            <Activity className="h-4 w-4 text-[#7F5AF0]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#191B23]">Profile Activity</h2>
          </div>

          <div className="mt-4 flex flex-col gap-4 border-l border-[#E8E9EF] pl-4">
            {activityItems.map((item) => (
              <div key={item.id} className="relative flex items-start justify-between gap-2">
                <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-[#7F5AF0] ring-4 ring-white" />
                <div className="min-w-0">
                  {item.href ? (
                    <Link
                      href={item.href}
                      className="block truncate text-xs font-semibold text-[#191B23] hover:text-[#7F5AF0]"
                    >
                      {item.title}
                    </Link>
                  ) : (
                    <p className="text-xs font-semibold text-[#191B23]">{item.title}</p>
                  )}
                  <p className="truncate text-[11px] text-[#717784]">{item.subtitle}</p>
                </div>
                <span className="shrink-0 text-[10px] text-[#717784]">
                  {formatDate(item.date)}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-8 sm:px-6 lg:px-8">
      <Skeleton className="h-44 w-full" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-52 w-full" />
    </div>
  );
}

export default function PublicProfilePage({ params }) {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <PublicProfileContent params={params} />
    </Suspense>
  );
}
