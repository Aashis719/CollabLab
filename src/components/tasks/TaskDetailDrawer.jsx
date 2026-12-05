"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  Award,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Pencil,
  Send,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/Toast";
import Avatar from "@/components/ui/Avatar";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Textarea from "@/components/ui/Textarea";

const STATUS_BADGE = {
  todo: { label: "To Do", variant: "primary" },
  in_progress: { label: "In Progress", variant: "warning" },
  review: { label: "Review", variant: "warning" },
  done: { label: "Done", variant: "success" },
};

const PRIORITY_BADGE = {
  low: { label: "Low", variant: "success" },
  medium: { label: "Medium", variant: "warning" },
  high: { label: "High", variant: "danger" },
  urgent: { label: "Urgent", variant: "danger" },
};

function formatActivityLine(event) {
  const actor = event.actor?.full_name || "System";
  switch (event.event_type) {
    case "task_created":
      return `${actor} created this task`;
    case "status_changed":
      return `${actor} changed status from ${event.details?.from} to ${event.details?.to}`;
    case "priority_changed":
      return `${actor} changed priority to ${event.details?.to}`;
    case "deadline_changed":
      return `${actor} updated the deadline`;
    case "assignee_added":
      return `${actor} assigned a team member`;
    case "assignee_removed":
      return `${actor} removed an assignee`;
    case "completion_submitted":
      return `${actor} submitted work for review`;
    case "completion_approved":
      return `${actor} approved a completion & verified experience`;
    case "completion_rejected":
      return `${actor} requested changes on a submission`;
    default:
      return `${actor} updated this task`;
  }
}

export default function TaskDetailDrawer({
  task,
  members = [],
  currentUserId,
  isOwner = false,
  onClose,
  onEditClick,
}) {
  const router = useRouter();
  const toast = useToast();

  const initialMySubmission = (task?.submissions || []).find(
    (s) => s.user_id === currentUserId
  );

  const [submissionNote, setSubmissionNote] = useState(
    initialMySubmission?.submission_note || ""
  );
  const [reviewFeedback, setReviewFeedback] = useState({});
  const [selectedAddMemberId, setSelectedAddMemberId] = useState("");
  const [busyAction, setBusyAction] = useState("");

  useEffect(() => {
    if (!task) return;
    function onKey(e) {
      if (e.key === "Escape") onClose?.();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [task, onClose]);

  if (!task) return null;

  const statusMeta = STATUS_BADGE[task.status] || STATUS_BADGE.todo;
  const priorityMeta = PRIORITY_BADGE[task.priority] || PRIORITY_BADGE.medium;

  const assignedIds = new Set((task.assignees || []).map((a) => a.user_id));
  const unassignedMembers = members.filter((m) => !assignedIds.has(m.user_id));
  const isAssignedToMe = assignedIds.has(currentUserId);
  const mySubmission = (task.submissions || []).find(
    (s) => s.user_id === currentUserId
  );
  const canSubmitWork =
    isAssignedToMe && (!mySubmission || mySubmission.status === "rejected");

  const submissionMap = new Map(
    (task.submissions || []).map((s) => [s.user_id, s])
  );

  async function handleStatusChange(nextStatus) {
    if (nextStatus === task.status || nextStatus === "done") return;
    setBusyAction("status");
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("update_task_status", {
        p_task_id: task.id,
        p_status: nextStatus,
      });
      if (error) throw error;
      toast.success("Status updated");
      router.refresh();
    } catch (err) {
      toast.error("Status change failed", err.message || "Please try again.");
    } finally {
      setBusyAction("");
    }
  }

  async function handleAssignMember() {
    const targetId = selectedAddMemberId || unassignedMembers[0]?.user_id;
    if (!targetId) return;
    setBusyAction("assign");
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("assign_task_member", {
        p_task_id: task.id,
        p_user_id: targetId,
      });
      if (error) throw error;
      toast.success("Member assigned");
      setSelectedAddMemberId("");
      router.refresh();
    } catch (err) {
      toast.error("Assignment failed", err.message || "Please try again.");
    } finally {
      setBusyAction("");
    }
  }

  async function handleUnassignMember(userId) {
    setBusyAction(`unassign-${userId}`);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("unassign_task_member", {
        p_task_id: task.id,
        p_user_id: userId,
      });
      if (error) throw error;
      toast.info("Assignee removed");
      router.refresh();
    } catch (err) {
      toast.error("Cannot remove assignee", err.message || "Please try again.");
    } finally {
      setBusyAction("");
    }
  }

  async function handleSubmitCompletion(event) {
    event.preventDefault();
    setBusyAction("submit");
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("submit_task_completion", {
        p_task_id: task.id,
        p_submission_note: submissionNote.trim() || null,
      });
      if (error) throw error;
      toast.success(
        "Completion submitted",
        "The project owner has been notified to review your work."
      );
      router.refresh();
    } catch (err) {
      toast.error("Submission failed", err.message || "Please try again.");
    } finally {
      setBusyAction("");
    }
  }

  async function handleReviewSubmission(submissionId, approve) {
    setBusyAction(`review-${submissionId}`);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("review_task_completion", {
        p_submission_id: submissionId,
        p_approve: approve,
        p_feedback: (reviewFeedback[submissionId] || "").trim() || null,
      });
      if (error) throw error;
      toast.success(
        approve ? "Submission approved" : "Changes requested",
        approve
          ? "Verified experience recorded for this contributor."
          : "The contributor can update and resubmit their work."
      );
      router.refresh();
    } catch (err) {
      toast.error("Review failed", err.message || "Please try again.");
    } finally {
      setBusyAction("");
    }
  }

  async function handleDeleteTask() {
    setBusyAction("delete");
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("delete_project_task", {
        p_task_id: task.id,
      });
      if (error) throw error;
      toast.info("Task deleted");
      onClose?.();
      router.refresh();
    } catch (err) {
      toast.error("Delete failed", err.message || "Could not delete task.");
    } finally {
      setBusyAction("");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#191B23]/40"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="flex h-full w-full max-w-4xl flex-col bg-white shadow-2xl overflow-hidden"
      >
        {/* Top Bar */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E8E9EF] px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md bg-[#E9E5FF] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#6B46E5]">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                TASK-{task.id.slice(0, 6).toUpperCase()}
              </span>
              <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
              <Badge variant={priorityMeta.variant}>{priorityMeta.label}</Badge>
            </div>
            <h2 className="mt-2 text-xl font-bold text-[#191B23]">{task.title}</h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close task drawer"
            className="rounded-lg p-1.5 text-[#717784] hover:bg-[#F8F9FC] hover:text-[#191B23] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 2-Column Body matching Image 3 (without task comments per PRD) */}
        <div className="flex-1 overflow-y-auto grid lg:grid-cols-12">
          {/* Main Left Column */}
          <div className="flex flex-col gap-6 p-6 lg:col-span-8 lg:border-r lg:border-[#E8E9EF]">
            <div>
              <h3 className="text-sm font-semibold text-[#191B23]">Description</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#717784] whitespace-pre-line">
                {task.description || "No detailed description provided."}
              </p>
            </div>

            {task.requiredSkills?.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-[#191B23]">Required Skills</h3>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {task.requiredSkills.map((sk) => (
                    <Badge key={sk.id} variant="primary">
                      {sk.name}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Independent Completion Submissions & Owner Approval */}
            <div className="rounded-2xl border border-[#E8E9EF] bg-[#F8F9FC] p-4">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-[#7F5AF0]" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-[#191B23]">
                  Completion Submissions &amp; Verification
                </h3>
              </div>
              <p className="mt-1 text-xs text-[#717784]">
                Each assignee submits independently. The task becomes Done only after every
                assignee&apos;s work is approved by the project owner.
              </p>

              {(task.assignees || []).length === 0 ? (
                <p className="mt-3 text-xs text-[#717784]">
                  No members assigned to this task yet.
                </p>
              ) : (
                <div className="mt-3 flex flex-col gap-3">
                  {task.assignees.map((assignee) => {
                    const sub = submissionMap.get(assignee.user_id);
                    const name = assignee.profile?.full_name || "Member";

                    return (
                      <div
                        key={assignee.user_id}
                        className="rounded-xl border border-[#E8E9EF] bg-white p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Avatar
                              src={assignee.profile?.avatar_url}
                              name={name}
                              size="sm"
                            />
                            <span className="text-xs font-semibold text-[#191B23]">
                              {name}
                            </span>
                          </div>
                          <Badge
                            variant={
                              sub?.status === "approved"
                                ? "success"
                                : sub?.status === "submitted"
                                ? "warning"
                                : sub?.status === "rejected"
                                ? "danger"
                                : "neutral"
                            }
                          >
                            {sub?.status === "approved"
                              ? "Approved & Verified"
                              : sub?.status === "submitted"
                              ? "Awaiting Review"
                              : sub?.status === "rejected"
                              ? "Changes Requested"
                              : "Not Submitted"}
                          </Badge>
                        </div>

                        {sub?.submission_note && (
                          <p className="mt-2 rounded-lg bg-[#F8F9FC] p-2.5 text-xs text-[#191B23]">
                            {sub.submission_note}
                          </p>
                        )}

                        {sub?.feedback && (
                          <p className="mt-2 text-xs text-[#B45309]">
                            <strong>Owner feedback:</strong> {sub.feedback}
                          </p>
                        )}

                        {isOwner && sub?.status === "submitted" && (
                          <div className="mt-3 flex flex-col gap-2 border-t border-[#E8E9EF] pt-3">
                            <input
                              type="text"
                              placeholder="Optional feedback note..."
                              value={reviewFeedback[sub.id] || ""}
                              onChange={(e) =>
                                setReviewFeedback((prev) => ({
                                  ...prev,
                                  [sub.id]: e.target.value,
                                }))
                              }
                              className="h-8 rounded-lg border border-[#E8E9EF] px-2.5 text-xs text-[#191B23]"
                            />
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={busyAction === `review-${sub.id}`}
                                onClick={() => handleReviewSubmission(sub.id, false)}
                              >
                                <X className="h-3.5 w-3.5 text-[#DC2626]" />
                                <span>Request Changes</span>
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                loading={busyAction === `review-${sub.id}`}
                                onClick={() => handleReviewSubmission(sub.id, true)}
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>Approve &amp; Verify</span>
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Assignee Submission Form */}
              {canSubmitWork && (
                <form
                  onSubmit={handleSubmitCompletion}
                  className="mt-4 flex flex-col gap-2.5 border-t border-[#E8E9EF] pt-4"
                >
                  <Textarea
                    label={
                      mySubmission?.status === "rejected"
                        ? "Update and resubmit your completion"
                        : "Submit your completion for owner review"
                    }
                    rows={2}
                    placeholder="Summarize what you completed or link relevant deliverables..."
                    value={submissionNote}
                    onChange={(e) => setSubmissionNote(e.target.value)}
                  />
                  <div className="flex justify-end">
                    <Button
                      type="submit"
                      size="sm"
                      loading={busyAction === "submit"}
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Submit Completion</span>
                    </Button>
                  </div>
                </form>
              )}
            </div>

            {/* Activity History */}
            <div>
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[#7F5AF0]" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-[#191B23]">Activity History</h3>
              </div>

              {(task.activity || []).length === 0 ? (
                <p className="mt-2 text-xs text-[#717784]">No activity events recorded.</p>
              ) : (
                <div className="mt-3 flex flex-col gap-2.5 border-l border-[#E8E9EF] pl-4">
                  {task.activity.map((ev) => (
                    <div key={ev.id} className="relative flex items-start justify-between gap-2 text-xs">
                      <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-[#7F5AF0]" />
                      <span className="text-[#191B23]">{formatActivityLine(ev)}</span>
                      <span className="shrink-0 text-[11px] text-[#717784]">
                        {new Date(ev.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Properties Sidebar */}
          <div className="flex flex-col gap-5 bg-[#F8F9FC]/60 p-6 lg:col-span-4">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#717784]">
                Task Properties
              </h3>

              <div className="mt-4 flex flex-col gap-3 text-xs">
                <div>
                  <p className="font-medium text-[#717784]">Assigned To</p>
                  <div className="mt-2 flex flex-col gap-2">
                    {(task.assignees || []).length === 0 ? (
                      <p className="text-[#717784]">Unassigned</p>
                    ) : (
                      task.assignees.map((a) => {
                        const sub = submissionMap.get(a.user_id);
                        const canUnassign = isOwner && sub?.status !== "approved";
                        return (
                          <div
                            key={a.user_id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-[#E8E9EF] bg-white px-2.5 py-1.5"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <Avatar
                                src={a.profile?.avatar_url}
                                name={a.profile?.full_name || "Member"}
                                size="sm"
                                className="h-6 w-6 text-[10px]"
                              />
                              <span className="truncate font-medium text-[#191B23]">
                                {a.profile?.full_name || "Member"}
                              </span>
                            </div>
                            {canUnassign && (
                              <button
                                type="button"
                                disabled={busyAction === `unassign-${a.user_id}`}
                                onClick={() => handleUnassignMember(a.user_id)}
                                aria-label="Unassign member"
                                className="text-[#717784] hover:text-[#DC2626] cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  {isOwner && unassignedMembers.length > 0 && (
                    <div className="mt-2 flex gap-1.5">
                      <select
                        aria-label="Select member to assign"
                        value={selectedAddMemberId || unassignedMembers[0]?.user_id || ""}
                        onChange={(e) => setSelectedAddMemberId(e.target.value)}
                        className="h-8 flex-1 rounded-lg border border-[#E8E9EF] bg-white px-2 text-xs text-[#191B23]"
                      >
                        {unassignedMembers.map((m) => (
                          <option key={m.user_id} value={m.user_id}>
                            {m.profile?.full_name || "Member"}
                          </option>
                        ))}
                      </select>
                      <Button
                        type="button"
                        size="sm"
                        loading={busyAction === "assign"}
                        onClick={handleAssignMember}
                        className="h-8 px-2.5"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-[#E8E9EF] pt-3">
                  <span className="inline-flex items-center gap-1.5 text-[#717784]">
                    <Calendar className="h-3.5 w-3.5" />
                    Due Date
                  </span>
                  <span className="font-medium text-[#191B23]">
                    {task.deadline
                      ? new Date(task.deadline).toLocaleDateString()
                      : "None"}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-[#717784]">Created By</span>
                  <span className="font-medium text-[#191B23]">
                    {task.creator?.full_name || "Owner"}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[#717784]">
                    <Clock className="h-3.5 w-3.5" />
                    Created At
                  </span>
                  <span className="font-medium text-[#191B23]">
                    {new Date(task.created_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>

            <div className="border-t border-[#E8E9EF] pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#717784]">
                Actions
              </h3>

              <div className="mt-3 flex flex-col gap-2">
                <label className="text-xs font-medium text-[#191B23]">
                  Move Status
                  <select
                    value={task.status === "done" ? "review" : task.status}
                    disabled={
                      busyAction === "status" || (task.status === "done" && !isOwner)
                    }
                    onChange={(e) => handleStatusChange(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-[#E8E9EF] bg-white px-2.5 text-xs text-[#191B23]"
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="review">Review</option>
                  </select>
                </label>

                {isOwner && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onEditClick?.(task)}
                      className="justify-start"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit Task Details</span>
                    </Button>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      loading={busyAction === "delete"}
                      onClick={handleDeleteTask}
                      className="justify-start text-[#DC2626] hover:bg-[#FEE2E2]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete Task</span>
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
