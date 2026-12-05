import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Clock,
  ExternalLink,
  ShieldAlert,
} from "lucide-react";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { getWorkspaceBundle } from "@/lib/services/workspace";
import WorkspaceHeader from "@/components/workspace/WorkspaceHeader";
import TeamRosterPanel from "@/components/workspace/TeamRosterPanel";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";
import Avatar from "@/components/ui/Avatar";

export const metadata = {
  title: "Project Workspace — Overview",
};

function formatEventLabel(event) {
  const actor = event.actor?.full_name || "A team member";
  switch (event.event_type) {
    case "task_created":
      return `${actor} created task "${event.details?.title || ""}"`;
    case "status_changed":
      return `${actor} moved "${event.taskTitle}" from ${event.details?.from} to ${event.details?.to}`;
    case "priority_changed":
      return `${actor} changed priority of "${event.taskTitle}" to ${event.details?.to}`;
    case "deadline_changed":
      return `${actor} updated deadline for "${event.taskTitle}"`;
    case "assignee_added":
      return `${actor} assigned a member to "${event.taskTitle}"`;
    case "assignee_removed":
      return `${actor} unassigned a member from "${event.taskTitle}"`;
    case "completion_submitted":
      return `${actor} submitted completion for "${event.taskTitle}"`;
    case "completion_approved":
      return `${actor} approved completion for "${event.taskTitle}"`;
    case "completion_rejected":
      return `${actor} requested changes on "${event.taskTitle}"`;
    default:
      return `${actor} updated "${event.taskTitle}"`;
  }
}

export default async function WorkspaceOverviewPage({ params }) {
  const { slug } = await params;
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=/projects/${slug}/workspace`);
  }

  const supabase = await createClient();
  const bundle = await getWorkspaceBundle(supabase, slug, user.id);

  if (!bundle) {
    return (
      <Card className="mx-auto max-w-lg py-12 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#FEE2E2] text-[#DC2626]">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-[#191B23]">Workspace access denied</h1>
        <p className="mt-2 text-sm text-[#717784]">
          Only the project owner and active project members can access this workspace.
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

  const {
    project,
    roles,
    members,
    isOwner,
    tasks,
    totalTasks,
    completedTasks,
    progressPct,
    projectSkills,
    pendingApplicationsCount,
  } = bundle;

  const recentActivity = tasks
    .flatMap((t) =>
      (t.activity || []).map((a) => ({
        ...a,
        taskTitle: t.title,
      }))
    )
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 5);

  const totalRoleOpenings = roles.reduce((acc, r) => acc + (r.openings || 0), 0);

  return (
    <div className="flex flex-col gap-6">
      <WorkspaceHeader
        project={project}
        isOwner={isOwner}
        pendingApplicationsCount={pendingApplicationsCount}
      />

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Left 8 Columns (matching Image 2) */}
        <div className="flex flex-col gap-5 xl:col-span-8">
          <Card className="rounded-2xl">
            <h2 className="text-base font-bold text-[#191B23]">Project Description</h2>
            <p className="mt-3 text-sm leading-relaxed text-[#191B23]/90 whitespace-pre-line">
              {project.description}
            </p>
          </Card>

          <Card className="rounded-2xl">
            <h2 className="text-base font-bold text-[#191B23]">Required Skills</h2>
            {projectSkills.length === 0 ? (
              <p className="mt-2 text-xs text-[#717784]">
                No specific skills tagged on project roles yet.
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {projectSkills.map((sk) => (
                  <Badge key={sk.id} variant="primary">
                    {sk.name}
                  </Badge>
                ))}
              </div>
            )}
          </Card>

          <Card className="rounded-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[#7F5AF0]" aria-hidden="true" />
                <h2 className="text-base font-bold text-[#191B23]">Project Progress</h2>
              </div>
              <span className="text-sm font-bold text-[#191B23]">{progressPct}%</span>
            </div>
            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#E8E9EF]">
              <div
                className="h-full rounded-full bg-[#7F5AF0] transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-[#717784]">
              {completedTasks} of {totalTasks} tasks approved and completed.
            </p>
          </Card>

          <Card className="rounded-2xl">
            <div className="flex items-center justify-between border-b border-[#E8E9EF] pb-3">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[#7F5AF0]" aria-hidden="true" />
                <h2 className="text-base font-bold text-[#191B23]">Recent Activity</h2>
              </div>
              <Link
                href={`/projects/${project.slug}/workspace/tasks`}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#7F5AF0] hover:underline"
              >
                <span>Open Tasks</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>

            {recentActivity.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#717784]">
                No task activity recorded yet. Create and assign tasks on the Kanban board.
              </p>
            ) : (
              <div className="mt-3 flex flex-col gap-3">
                {recentActivity.map((event) => (
                  <div
                    key={event.id}
                    className="flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar
                        src={event.actor?.avatar_url}
                        name={event.actor?.full_name || "Member"}
                        size="sm"
                        className="h-6 w-6 text-[9px]"
                      />
                      <span className="truncate text-[#191B23]">
                        {formatEventLabel(event)}
                      </span>
                    </div>
                    <span className="shrink-0 text-[11px] text-[#717784]">
                      {new Date(event.created_at).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="rounded-2xl">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#7F5AF0]" aria-hidden="true" />
              <h2 className="text-base font-bold text-[#191B23]">Project Timeline</h2>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-4 text-center">
              <div className="rounded-xl border border-[#E8E9EF] bg-[#F8F9FC] p-3">
                <p className="text-xs font-semibold text-[#191B23]">Project Created</p>
                <p className="mt-1 text-[11px] text-[#717784]">
                  {new Date(project.created_at).toLocaleDateString()}
                </p>
              </div>
              <div className="rounded-xl border border-[#E8E9EF] bg-[#F8F9FC] p-3">
                <p className="text-xs font-semibold text-[#191B23]">Start Date</p>
                <p className="mt-1 text-[11px] text-[#717784]">
                  {project.start_date
                    ? new Date(project.start_date).toLocaleDateString()
                    : "Not set"}
                </p>
              </div>
              <div className="rounded-xl border border-[#E8E9EF] bg-[#F8F9FC] p-3">
                <p className="text-xs font-semibold text-[#191B23]">Current Status</p>
                <p className="mt-1 text-[11px] capitalize text-[#6B46E5] font-medium">
                  {project.status.replace("_", " ")}
                </p>
              </div>
              <div className="rounded-xl border border-[#E8E9EF] bg-[#F8F9FC] p-3">
                <p className="text-xs font-semibold text-[#191B23]">Target Launch</p>
                <p className="mt-1 text-[11px] text-[#717784]">
                  {project.target_completion_date
                    ? new Date(project.target_completion_date).toLocaleDateString()
                    : "Not set"}
                </p>
              </div>
            </div>
          </Card>
        </div>

        {/* Right 4 Columns (matching Image 2) */}
        <div className="flex flex-col gap-5 xl:col-span-4">
          <Card className="rounded-2xl">
            <h2 className="border-b border-[#E8E9EF] pb-3 text-sm font-bold text-[#191B23]">
              Project Information
            </h2>

            <dl className="mt-3.5 flex flex-col gap-2.5 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-[#717784]">Created On</dt>
                <dd className="font-medium text-[#191B23]">
                  {new Date(project.created_at).toLocaleDateString()}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#717784]">Last Updated</dt>
                <dd className="font-medium text-[#191B23]">
                  {new Date(project.updated_at).toLocaleDateString()}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#717784]">Start Date</dt>
                <dd className="font-medium text-[#191B23]">
                  {project.start_date
                    ? new Date(project.start_date).toLocaleDateString()
                    : "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#717784]">Expected Completion</dt>
                <dd className="font-medium text-[#191B23]">
                  {project.target_completion_date
                    ? new Date(project.target_completion_date).toLocaleDateString()
                    : "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#717784]">Visibility</dt>
                <dd>
                  <Badge variant={project.visibility === "public" ? "success" : "warning"}>
                    {project.visibility}
                  </Badge>
                </dd>
              </div>
            </dl>
          </Card>

          {project.owner && (
            <Card className="rounded-2xl">
              <p className="text-xs font-medium text-[#717784]">Project Owner</p>
              <div className="mt-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar
                    src={project.owner.avatar_url}
                    name={project.owner.full_name}
                    size="md"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#191B23]">
                      {project.owner.full_name}
                    </p>
                    <p className="truncate font-mono text-xs text-[#717784]">
                      @{project.owner.username}
                    </p>
                  </div>
                </div>
                <Link
                  href={`/profile/${project.owner.username}`}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[#E8E9EF] bg-[#F8F9FC] px-2.5 text-xs font-medium text-[#191B23] hover:border-[#7F5AF0]"
                >
                  <span>Profile</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </Link>
              </div>
            </Card>
          )}

          <TeamRosterPanel
            projectId={project.id}
            projectSlug={project.slug}
            members={members}
            totalCapacity={totalRoleOpenings}
            isOwner={isOwner}
            currentUserId={user.id}
          />
        </div>
      </div>
    </div>
  );
}
