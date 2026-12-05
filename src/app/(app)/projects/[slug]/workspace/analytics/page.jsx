import Link from "next/link";
import { redirect } from "next/navigation";
import { Activity, AlertTriangle, CheckCircle2, ShieldAlert, Users } from "lucide-react";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { getWorkspaceBundle } from "@/lib/services/workspace";
import { analyzeProjectHealth } from "@/lib/algorithms/projectHealth";
import WorkspaceHeader from "@/components/workspace/WorkspaceHeader";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";
import Avatar from "@/components/ui/Avatar";

export const metadata = {
  title: "Project Workspace — Analytics",
};

export default async function WorkspaceAnalyticsPage({ params }) {
  const { slug } = await params;
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=/projects/${slug}/workspace/analytics`);
  }

  const supabase = await createClient();
  const bundle = await getWorkspaceBundle(supabase, slug, user.id);

  if (!bundle) {
    return (
      <Card className="mx-auto max-w-lg py-12 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#FEE2E2] text-[#DC2626]">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-[#191B23]">Access denied</h1>
        <p className="mt-2 text-sm text-[#717784]">
          Only active project members can view project analytics.
        </p>
      </Card>
    );
  }

  const { tasks, members } = bundle;
  const now = new Date();
  const total = tasks.length;
  const completed = tasks.filter((t) => t.status === "done").length;
  const pending = tasks.filter((t) => t.status === "todo").length;
  const inProgress = tasks.filter((t) => t.status === "in_progress").length;
  const awaitingReview = tasks.filter((t) => t.status === "review").length;
  const overdue = tasks.filter(
    (t) => t.status !== "done" && t.deadline && new Date(t.deadline) < now
  ).length;

  const health = analyzeProjectHealth({ tasks, members, now });

  const workloadPerMember = members.map((member) => {
    const assignedTasks = tasks.filter((t) =>
      (t.assignees || []).some((a) => a.user_id === member.user_id)
    );
    const openCount = assignedTasks.filter((t) => t.status !== "done").length;
    const doneCount = assignedTasks.filter((t) => t.status === "done").length;
    return {
      ...member,
      totalAssigned: assignedTasks.length,
      openCount,
      doneCount,
    };
  });

  const metrics = [
    { label: "Total Tasks", value: total },
    { label: "Completed Tasks", value: completed },
    { label: "Pending (To Do)", value: pending },
    { label: "In Progress", value: inProgress },
    { label: "Awaiting Review", value: awaitingReview },
    { label: "Overdue Tasks", value: overdue },
    { label: "Active Team Members", value: members.length },
    { label: "Project Health Score", value: `${health.healthScore}/100` },
  ];

  return (
    <div className="flex flex-col gap-6">
      <WorkspaceHeader
        project={bundle.project}
        isOwner={bundle.isOwner}
        pendingApplicationsCount={bundle.pendingApplicationsCount}
      />

      {/* Core Metric Cards (no trend/priority charts or exports per PRD) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((m) => (
          <Card key={m.label} className="rounded-2xl p-5">
            <p className="text-xs font-medium text-[#717784]">{m.label}</p>
            <p className="mt-1.5 text-2xl font-bold text-[#191B23]">{m.value}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Algorithm 3: Health & Risk Indicators */}
        <Card className="rounded-2xl lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E9EF] pb-4">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-[#7F5AF0]" aria-hidden="true" />
              <div>
                <h2 className="text-base font-bold text-[#191B23]">
                  Project Health &amp; Risk Detection
                </h2>
                <p className="text-xs text-[#717784]">
                  Risk Score: <strong>{health.riskScore}/100</strong> (lower is healthier)
                </p>
              </div>
            </div>
            <Badge variant={health.variant}>{health.status}</Badge>
          </div>

          <div className="mt-4 flex flex-col gap-3.5">
            {health.indicators.map((ind) => (
              <div
                key={ind.key}
                className="rounded-xl border border-[#E8E9EF] bg-[#F8F9FC] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#191B23]">
                    {ind.label}
                  </span>
                  <span className="text-xs font-bold text-[#191B23]">
                    {ind.score}/100
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E8E9EF]">
                  <div
                    className={`h-full rounded-full ${
                      ind.severity === "high"
                        ? "bg-[#DC2626]"
                        : ind.severity === "medium"
                        ? "bg-[#D97706]"
                        : "bg-[#16A34A]"
                    }`}
                    style={{ width: `${ind.score}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-[#717784]">{ind.explanation}</p>
              </div>
            ))}
          </div>

          <div className="mt-5 rounded-xl border border-[#E9E5FF] bg-[#F4F1FF]/60 p-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[#7F5AF0]" aria-hidden="true" />
              <h3 className="text-xs font-bold text-[#191B23]">Suggested Actions</h3>
            </div>
            <ul className="mt-2 flex flex-col gap-1.5 text-xs text-[#191B23]/90">
              {health.suggestedActions.map((action, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7F5AF0]"
                    aria-hidden="true"
                  />
                  <span>{action}</span>
                </li>
              ))}
            </ul>
          </div>
        </Card>

        {/* Workload per Member */}
        <Card className="rounded-2xl lg:col-span-5 h-fit">
          <div className="flex items-center justify-between border-b border-[#E8E9EF] pb-4">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-[#7F5AF0]" aria-hidden="true" />
              <h2 className="text-base font-bold text-[#191B23]">Workload per Member</h2>
            </div>
            <Link
              href={`/projects/${bundle.project.slug}/workspace/tasks`}
              className="text-xs font-semibold text-[#7F5AF0] hover:underline"
            >
              Tasks →
            </Link>
          </div>

          <div className="mt-4 flex flex-col gap-3">
            {workloadPerMember.map((member) => {
              const name = member.profile?.full_name || "Member";
              return (
                <div
                  key={member.user_id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#E8E9EF] bg-[#F8F9FC] p-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar
                      src={member.profile?.avatar_url}
                      name={name}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#191B23]">
                        {name}
                      </p>
                      <p className="truncate text-[11px] text-[#717784]">
                        {member.roleTitle}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-bold text-[#191B23]">
                      {member.openCount} open
                    </p>
                    <p className="text-[11px] text-[#717784]">
                      {member.doneCount} done
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
