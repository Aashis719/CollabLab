import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Activity,
  ArrowRight,
  Bell,
  CheckCircle2,
  ClipboardList,
  FolderKanban,
  Home,
  Plus,
  Star,
  Users,
} from "lucide-react";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { listMyProjects, listPublicProjects } from "@/lib/services/projects";
import Card from "@/components/ui/Card";
import ProjectCard from "@/components/projects/ProjectCard";
import DashboardDiscoverFeed from "@/components/projects/DashboardDiscoverFeed";
import EmptyState from "@/components/ui/EmptyState";

export const metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/dashboard");
  }

  const supabase = await createClient();

  const [
    profileRes,
    connectionsCountRes,
    savedRes,
    tasksDueRes,
    notificationsRes,
    myProjectsRes,
    publicProjectsRes,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("username, full_name, headline")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("connections")
      .select("id", { count: "exact", head: true })
      .eq("status", "accepted")
      .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`),
    supabase
      .from("saved_projects")
      .select("project_id")
      .eq("user_id", user.id),
    supabase
      .from("task_assignees")
      .select("task_id, tasks!inner(id, title, status, deadline, projects(title, slug))")
      .eq("user_id", user.id)
      .neq("tasks.status", "done")
      .limit(4),
    supabase
      .from("notifications")
      .select("id, title, body, created_at, is_read")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(4),
    listMyProjects(supabase, user.id),
    listPublicProjects(supabase, { pageSize: 18 }),
  ]);

  const profile = profileRes.data || null;
  const connectionsCount = connectionsCountRes.count || 0;
  const savedProjectIds = (savedRes.data || []).map((row) => row.project_id);
  const upcomingTasks = (tasksDueRes.data || [])
    .map((row) => row.tasks)
    .filter(Boolean);
  const recentNotifications = notificationsRes.data || [];

  const myProjects = (myProjectsRes.projects || []).filter(
    (p) => p.status !== "archived"
  );
  const publicProjects = publicProjectsRes.projects || [];

  const fullName =
    profile?.full_name || user?.user_metadata?.full_name || user?.email || "Collaborator";
  const firstName = fullName.split(/\s+/)[0];

  const stats = [
    {
      label: "My Projects",
      value: myProjects.length,
      href: "/projects",
      icon: FolderKanban,
      iconBg: "bg-[#E9E5FF] text-[#7F5AF0]",
    },
    {
      label: "Connections",
      value: connectionsCount,
      href: "/connections",
      icon: Users,
      iconBg: "bg-[#EDE9FE] text-[#6D28D9]",
    },
    {
      label: "Tasks Due",
      value: upcomingTasks.length,
      href: "/projects",
      icon: CheckCircle2,
      iconBg: "bg-[#DCFCE7] text-[#16A34A]",
    },
    {
      label: "Saved Projects",
      value: savedProjectIds.length,
      href: "/saved",
      icon: Star,
      iconBg: "bg-[#FEF3C7] text-[#D97706]",
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Breadcrumb */}
      {/* <div className="flex items-center gap-2 text-xs font-medium text-[#717784]">
        <Home className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Dashboard</span>
      </div> */}

      {/* Greeting Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#191B23] sm:text-3xl">
            Welcome back, {firstName}!
          </h1>
          <p className="mt-1 text-sm text-[#717784]">
            Find great projects, collaborate with peers, and build something meaningful.
          </p>
        </div>

        <Link
          href="/projects/new"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#7F5AF0] px-4 text-sm font-semibold text-white shadow-2xs hover:bg-[#6B46E5] self-start"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Create Project</span>
        </Link>
      </div>

      {/* 4 Stat Cards (exact match to Image 1) */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Link key={stat.label} href={stat.href} className="group">
              <Card className="flex items-center justify-between rounded-2xl p-5 transition-all group-hover:shadow-md">
                <div className="flex items-center gap-3.5">
                  <span
                    className={`flex h-11 w-11 items-center justify-center rounded-xl ${stat.iconBg}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-2xl font-bold text-[#191B23]">{stat.value}</p>
                    <p className="text-xs font-medium text-[#717784]">{stat.label}</p>
                  </div>
                </div>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F8F9FC] text-[#7F5AF0] group-hover:bg-[#E9E5FF]">
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Main Content + Right Rail */}
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="flex flex-col gap-7 xl:col-span-8">
          {/* Your Projects */}
          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#191B23]">Your Projects</h2>
              <Link
                href="/projects"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#7F5AF0] hover:text-[#6B46E5]"
              >
                <span>View all</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {myProjects.length === 0 ? (
              <EmptyState
                icon={FolderKanban}
                title="No projects yet"
                description="Create your own project or explore public projects to join a team."
                action={
                  <Link
                    href="/projects/new"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#7F5AF0] px-4 text-xs font-semibold text-white hover:bg-[#6B46E5]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Create Project</span>
                  </Link>
                }
              />
            ) : (
          
<div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
  {myProjects.slice(0, 3).map((project) => (
    <ProjectCard
      key={project.id}
      project={project}
      showOwnerEdit={project.myMembershipType === "owner"}
      badgeOverride={
        project.myMembershipType === "owner" ? "Owner" : "Member"
      }
    />
  ))}
</div>

            )}
          </section>

          {/* Discover Projects */}
          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#191B23]">Discover Projects</h2>
              <Link
                href="/discover"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#7F5AF0] hover:text-[#6B46E5]"
              >
                <span>View all</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <DashboardDiscoverFeed
              projects={publicProjects}
              currentUserId={user.id}
              savedProjectIds={savedProjectIds}
            />
          </section>
        </div>

        {/* Right Rail: Upcoming Tasks + Recent Activity */}
        <div className="flex flex-col gap-5 xl:col-span-4">
          <Card className="rounded-2xl">
            <div className="flex items-center justify-between border-b border-[#E8E9EF] pb-3">
              <h2 className="text-sm font-bold text-[#191B23]">Upcoming Tasks</h2>
              <Link
                href="/projects"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#7F5AF0] hover:text-[#6B46E5]"
              >
                <span>View all</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>

            {upcomingTasks.length === 0 ? (
              <div className="flex flex-col items-center py-8 text-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F8F9FC] border border-[#E8E9EF] text-[#717784]">
                  <ClipboardList className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="mt-3 text-sm font-medium text-[#191B23]">
                  No upcoming tasks
                </p>
                <p className="mt-1 text-xs text-[#717784]">
                  Assigned project tasks and deadlines will appear here.
                </p>
              </div>
            ) : (
              <div className="mt-3 flex flex-col divide-y divide-[#E8E9EF]">
                {upcomingTasks.map((task) => (
                  <div key={task.id} className="py-2.5 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#191B23]">
                        {task.title}
                      </p>
                      <p className="truncate text-[11px] text-[#717784]">
                        {task.projects?.title || "Project task"}
                      </p>
                    </div>
                    {task.deadline && (
                      <span className="shrink-0 rounded bg-[#E9E5FF]/60 px-2 py-0.5 text-[10px] font-medium text-[#6B46E5]">
                        {new Date(task.deadline).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="rounded-2xl">
            <div className="flex items-center justify-between border-b border-[#E8E9EF] pb-3">
              <h2 className="text-sm font-bold text-[#191B23]">Recent Activity</h2>
              <Link
                href="/notifications"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#7F5AF0] hover:text-[#6B46E5]"
              >
                <span>View all</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>

            {recentNotifications.length === 0 ? (
              <div className="flex flex-col items-center py-8 text-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F8F9FC] border border-[#E8E9EF] text-[#717784]">
                  <Activity className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="mt-3 text-sm font-medium text-[#191B23]">
                  No recent activity
                </p>
                <p className="mt-1 text-xs text-[#717784]">
                  Project applications, task updates, and mentions will show up here.
                </p>
              </div>
            ) : (
              <div className="mt-3 flex flex-col gap-3">
                {recentNotifications.map((notif) => (
                  <div key={notif.id} className="flex items-start gap-2.5">
                    <span className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E9E5FF] text-[#7F5AF0]">
                      <Bell className="h-3 w-3" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#191B23]">
                        {notif.title}
                      </p>
                      {notif.body && (
                        <p className="text-[11px] text-[#717784] line-clamp-2">
                          {notif.body}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
