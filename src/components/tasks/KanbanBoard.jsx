"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Calendar,
  CheckCircle2,
  Plus,
  Search,
  Sparkles,
  UserPlus,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { recommendTaskMembers } from "@/lib/algorithms/taskRecommendation";
import { useToast } from "@/components/ui/Toast";
import Avatar from "@/components/ui/Avatar";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import TaskFormModal from "@/components/tasks/TaskFormModal";
import TaskDetailDrawer from "@/components/tasks/TaskDetailDrawer";

const COLUMNS = [
  { id: "todo", label: "To Do", dotColor: "bg-[#7F5AF0]", headerBg: "bg-[#F4F1FF]" },
  {
    id: "in_progress",
    label: "In Progress",
    dotColor: "bg-[#0284C7]",
    headerBg: "bg-[#EFF6FF]",
  },
  { id: "review", label: "Review", dotColor: "bg-[#D97706]", headerBg: "bg-[#FFFBEB]" },
  { id: "done", label: "Done", dotColor: "bg-[#16A34A]", headerBg: "bg-[#F0FDF4]" },
];

const PRIORITY_META = {
  low: { label: "Low", dot: "bg-[#16A34A]", text: "text-[#15803D]" },
  medium: { label: "Medium", dot: "bg-[#D97706]", text: "text-[#B45309]" },
  high: { label: "High", dot: "bg-[#DC2626]", text: "text-[#B91C1C]" },
  urgent: { label: "Urgent", dot: "bg-[#991B1B]", text: "text-[#991B1B]" },
};

export default function KanbanBoard({
  project,
  tasks = [],
  members = [],
  skillsCatalog = [],
  currentUserId,
  isOwner = false,
}) {
  const router = useRouter();
  const toast = useToast();

  const [search, setSearch] = useState("");
  const [memberFilter, setMemberFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [skillFilter, setSkillFilter] = useState("");

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editTask, setEditTask] = useState(null);
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [recTaskId, setRecTaskId] = useState("");
  const [assigningUserId, setAssigningUserId] = useState(null);

  const selectedTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) || null,
    [tasks, selectedTaskId]
  );

  const openTasks = useMemo(
    () => tasks.filter((t) => t.status !== "done"),
    [tasks]
  );

  const activeRecTask = useMemo(() => {
    if (recTaskId) {
      const match = openTasks.find((t) => t.id === recTaskId);
      if (match) return match;
    }
    return openTasks.find((t) => (t.assignees || []).length === 0) || openTasks[0] || null;
  }, [openTasks, recTaskId]);

  const rankedRecommendations = useMemo(() => {
    if (!activeRecTask || members.length === 0) return [];
    const assignedSet = new Set((activeRecTask.assignees || []).map((a) => a.user_id));
    const availableCandidates = members.filter((m) => !assignedSet.has(m.user_id));

    return recommendTaskMembers(
      {
        title: activeRecTask.title,
        description: activeRecTask.description,
        requiredSkillIds: (activeRecTask.requiredSkills || []).map((s) => s.id),
      },
      availableCandidates
    ).slice(0, 4);
  }, [activeRecTask, members]);

  async function handleQuickAssign(userId) {
    if (!activeRecTask || !isOwner) return;
    setAssigningUserId(userId);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("assign_task_member", {
        p_task_id: activeRecTask.id,
        p_user_id: userId,
      });
      if (error) throw error;
      toast.success("Member assigned", `Assigned to "${activeRecTask.title}".`);
      router.refresh();
    } catch (err) {
      toast.error("Assignment failed", err.message || "Please try again.");
    } finally {
      setAssigningUserId(null);
    }
  }

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (
        q &&
        !t.title.toLowerCase().includes(q) &&
        !(t.description || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      if (
        memberFilter &&
        !(t.assignees || []).some((a) => a.user_id === memberFilter)
      ) {
        return false;
      }
      if (priorityFilter && t.priority !== priorityFilter) {
        return false;
      }
      if (
        skillFilter &&
        !(t.requiredSkills || []).some((sk) => sk.id === skillFilter)
      ) {
        return false;
      }
      return true;
    });
  }, [tasks, search, memberFilter, priorityFilter, skillFilter]);

  return (
    <div className="flex flex-col gap-5">
      {/* Top Filter & Create Bar */}
      {/* <div className="flex flex-col gap-3 rounded-2xl border border-[#E8E9EF] bg-white p-4 shadow-2xs lg:flex-row lg:items-center lg:justify-between">
        <div className="grid flex-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#717784]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks..."
              className="h-9 w-full rounded-lg border border-[#E8E9EF] bg-[#F8F9FC] pl-9 pr-3 text-xs text-[#191B23]"
            />
          </div>

          <select
            aria-label="Filter by member"
            value={memberFilter}
            onChange={(e) => setMemberFilter(e.target.value)}
            className="h-9 rounded-lg border border-[#E8E9EF] bg-white px-2.5 text-xs text-[#191B23]"
          >
            <option value="">All Members</option>
            {members.map((m) => (
              <option key={m.user_id} value={m.user_id}>
                {m.profile?.full_name || "Member"}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="h-9 rounded-lg border border-[#E8E9EF] bg-white px-2.5 text-xs text-[#191B23]"
          >
            <option value="">All Priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>

          <select
            aria-label="Filter by required skill"
            value={skillFilter}
            onChange={(e) => setSkillFilter(e.target.value)}
            className="h-9 rounded-lg border border-[#E8E9EF] bg-white px-2.5 text-xs text-[#191B23]"
          >
            <option value="">All Skills</option>
            {skillsCatalog.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        {isOwner && (
          <Button
            type="button"
            size="sm"
            onClick={() => setCreateModalOpen(true)}
            className="h-9 shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Create Task</span>
          </Button>
        )}
      </div> */}

      {tasks.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="No tasks created yet"
          description={
            isOwner
              ? "Create your first task and review ranked member recommendations."
              : "The project owner has not added any tasks to this workspace yet."
          }
          action={
            isOwner ? (
              <Button type="button" onClick={() => setCreateModalOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create First Task</span>
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="grid gap-5 xl:grid-cols-12">
          {/* 4-Column Kanban Board */}
          <div className="grid gap-4 sm:grid-cols-2 xl:col-span-12 xl:grid-cols-4">
            {COLUMNS.map((col) => {
              const columnTasks = filteredTasks.filter((t) => t.status === col.id);

              return (
                <div
                  key={col.id}
                  className="flex flex-col rounded-2xl border border-[#E8E9EF] bg-[#F8F9FC] p-3"
                >
                  <div
                    className={`flex items-center justify-between rounded-xl px-3 py-2 ${col.headerBg}`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`h-2.5 w-2.5 rounded-full ${col.dotColor}`} />
                      <span className="text-xs font-bold text-[#191B23]">
                        {col.label}
                      </span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#717784]">
                        {columnTasks.length}
                      </span>
                    </div>

                    {isOwner && col.id === "todo" && (
                      <button
                        type="button"
                        onClick={() => setCreateModalOpen(true)}
                        className="text-[11px] font-semibold text-[#7F5AF0] hover:underline cursor-pointer"
                      >
                        + Add
                      </button>
                    )}
                  </div>

                  <div className="mt-3 flex flex-col gap-2.5">
                    {columnTasks.length === 0 ? (
                      <p className="py-6 text-center text-[11px] text-[#717784]">
                        No tasks
                      </p>
                    ) : (
                      columnTasks.map((task) => {
                        const pMeta = PRIORITY_META[task.priority] || PRIORITY_META.medium;
                        const approvedCount = (task.submissions || []).filter(
                          (s) => s.status === "approved"
                        ).length;
                        const assigneeCount = (task.assignees || []).length;

                        return (
                          <button
                            key={task.id}
                            type="button"
                            onClick={() => setSelectedTaskId(task.id)}
                            className="flex flex-col rounded-xl border border-[#E8E9EF] bg-white p-3.5 text-left shadow-2xs transition-all hover:border-[#7F5AF0]/50 hover:shadow-md cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${pMeta.text}`}
                              >
                                <span className={`h-2 w-2 rounded-full ${pMeta.dot}`} />
                                {pMeta.label}
                              </span>

                              {assigneeCount > 0 && (
                                <span className="text-[10px] font-medium text-[#717784]">
                                  {approvedCount}/{assigneeCount} approved
                                </span>
                              )}
                            </div>

                            <h3 className="mt-2 text-xs font-semibold text-[#191B23] line-clamp-2">
                              {task.title}
                            </h3>

                            {task.description && (
                              <p className="mt-1 text-[11px] text-[#717784] line-clamp-2">
                                {task.description}
                              </p>
                            )}

                            {task.requiredSkills?.length > 0 && (
                              <div className="mt-2.5 flex flex-wrap gap-1">
                                {task.requiredSkills.slice(0, 2).map((sk) => (
                                  <span
                                    key={sk.id}
                                    className="rounded bg-[#E9E5FF]/60 px-1.5 py-0.5 text-[10px] font-medium text-[#6B46E5]"
                                  >
                                    {sk.name}
                                  </span>
                                ))}
                                {task.requiredSkills.length > 2 && (
                                  <span className="rounded bg-[#F8F9FC] px-1.5 py-0.5 text-[10px] text-[#717784]">
                                    +{task.requiredSkills.length - 2}
                                  </span>
                                )}
                              </div>
                            )}

                            <div className="mt-3 flex items-center justify-between border-t border-[#E8E9EF] pt-2.5">
                              <div className="flex -space-x-1.5">
                                {(task.assignees || []).slice(0, 3).map((a) => (
                                  <Avatar
                                    key={a.user_id}
                                    src={a.profile?.avatar_url}
                                    name={a.profile?.full_name || "Member"}
                                    size="sm"
                                    className="h-5 w-5 text-[8px] ring-2 ring-white"
                                  />
                                ))}
                                {assigneeCount === 0 && (
                                  <span className="text-[10px] text-[#717784]">
                                    Unassigned
                                  </span>
                                )}
                              </div>

                              {task.deadline && (
                                <span className="inline-flex items-center gap-1 text-[10px] text-[#717784]">
                                  <Calendar className="h-3 w-3" aria-hidden="true" />
                                  {new Date(task.deadline).toLocaleDateString()}
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Rail: Live Algorithm 1 Member Recommendations (matching Image 4) */}
          <div className="flex flex-col gap-4 xl:col-span-3">
            {/* <Card className="rounded-2xl">
              <div className="flex items-center gap-2 border-b border-[#E8E9EF] pb-3">
                <Sparkles className="h-4 w-4 text-[#7F5AF0]" aria-hidden="true" />
                <div>
                  <h2 className="text-sm font-bold text-[#191B23]">
                    Recommend Members
                  </h2>
                  <p className="text-[11px] text-[#717784]">
                    Based on task requirements
                  </p>
                </div>
              </div>

              {openTasks.length === 0 ? (
                <p className="mt-3 text-xs text-[#717784]">
                  No open tasks requiring assignment.
                </p>
              ) : (
                <>
                  <div className="mt-3">
                    <label className="text-[11px] font-medium text-[#717784]">
                      Target task
                      <select
                        value={activeRecTask?.id || ""}
                        onChange={(e) => setRecTaskId(e.target.value)}
                        className="mt-1 h-8 w-full rounded-lg border border-[#E8E9EF] bg-[#F8F9FC] px-2 text-xs text-[#191B23]"
                      >
                        {openTasks.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.title}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {rankedRecommendations.length === 0 ? (
                    <div className="mt-4 flex items-center gap-2 rounded-xl bg-[#F8F9FC] p-3 text-xs text-[#717784]">
                      <Users className="h-4 w-4 shrink-0" />
                      <span>All active team members are already assigned to this task.</span>
                    </div>
                  ) : (
                    <div className="mt-4 flex flex-col gap-3">
                      {rankedRecommendations.map((rec) => {
                        const name = rec.profile?.full_name || "Member";
                        return (
                          <div
                            key={rec.user_id}
                            className="rounded-xl border border-[#E8E9EF] bg-[#F8F9FC] p-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <Avatar
                                  src={rec.profile?.avatar_url}
                                  name={name}
                                  size="sm"
                                />
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-semibold text-[#191B23]">
                                    {name}
                                  </p>
                                  <p className="truncate text-[10px] text-[#717784]">
                                    @{rec.profile?.username || "member"}
                                  </p>
                                </div>
                              </div>
                              <Badge variant="primary">{rec.score}% Match</Badge>
                            </div>

                            <ul className="mt-2.5 flex flex-col gap-1 text-[11px] text-[#717784]">
                              {rec.explanations.map((reason, idx) => (
                                <li key={idx} className="leading-snug">
                                  • {reason}
                                </li>
                              ))}
                            </ul>

                            {isOwner && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                loading={assigningUserId === rec.user_id}
                                onClick={() => handleQuickAssign(rec.user_id)}
                                className="mt-3 h-8 w-full bg-white text-xs"
                              >
                                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Select Member</span>
                              </Button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="mt-4 rounded-xl border border-[#E9E5FF] bg-[#F4F1FF]/70 p-3 text-[11px] text-[#717784]">
                    <strong className="text-[#191B23]">Why these recommendations?</strong>{" "}
                    Weighted by declared skills (50%), verified past task experience (30%),
                    and on-time reliability (20%).
                  </div>
                </>
              )}
            </Card> */}
          </div>
        </div>
      )}

      {isOwner && (createModalOpen || Boolean(editTask)) && (
        <TaskFormModal
          key={editTask ? `edit-${editTask.id}` : "create-task"}
          open={createModalOpen || Boolean(editTask)}
          onClose={() => {
            setCreateModalOpen(false);
            setEditTask(null);
          }}
          mode={editTask ? "edit" : "create"}
          projectId={project.id}
          initialTask={editTask}
          members={members}
          skillsCatalog={skillsCatalog}
        />
      )}

      {selectedTask && (
        <TaskDetailDrawer
          key={selectedTask.id}
          task={selectedTask}
          members={members}
          currentUserId={currentUserId}
          isOwner={isOwner}
          onClose={() => setSelectedTaskId(null)}
          onEditClick={(t) => setEditTask(t)}
        />
      )}
    </div>
  );
}
