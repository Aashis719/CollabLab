"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Save, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { recommendTaskMembers } from "@/lib/algorithms/taskRecommendation";
import { useToast } from "@/components/ui/Toast";
import Modal from "@/components/ui/Modal";
import Input from "@/components/ui/Input";
import Textarea from "@/components/ui/Textarea";
import Select from "@/components/ui/Select";
import Button from "@/components/ui/Button";
import Avatar from "@/components/ui/Avatar";
import Badge from "@/components/ui/Badge";

const PRIORITY_OPTIONS = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

function toDateInputValue(isoString) {
  if (!isoString) return "";
  try {
    return new Date(isoString).toISOString().slice(0, 10);
  } catch {
    return "";
  }
}

export default function TaskFormModal({
  open,
  onClose,
  mode = "create",
  projectId,
  initialTask = null,
  members = [],
  skillsCatalog = [],
}) {
  const router = useRouter();
  const toast = useToast();

  const [title, setTitle] = useState(
    mode === "edit" && initialTask ? initialTask.title || "" : ""
  );
  const [description, setDescription] = useState(
    mode === "edit" && initialTask ? initialTask.description || "" : ""
  );
  const [priority, setPriority] = useState(
    mode === "edit" && initialTask ? initialTask.priority || "medium" : "medium"
  );
  const [deadline, setDeadline] = useState(
    mode === "edit" && initialTask ? toDateInputValue(initialTask.deadline) : ""
  );
  const [skillIds, setSkillIds] = useState(
    mode === "edit" && initialTask
      ? (initialTask.requiredSkills || []).map((s) => s.id)
      : []
  );
  const [assigneeIds, setAssigneeIds] = useState(
    mode === "edit" && initialTask
      ? (initialTask.assignees || []).map((a) => a.user_id)
      : []
  );
  const [skillSearch, setSkillSearch] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);

  const recommendations = useMemo(() => {
    if (mode !== "create" || members.length === 0) return [];
    return recommendTaskMembers(
      {
        title,
        description,
        requiredSkillIds: skillIds,
      },
      members
    );
  }, [mode, title, description, skillIds, members]);

  function toggleSkill(id) {
    setSkillIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleAssignee(userId) {
    setAssigneeIds((prev) =>
      prev.includes(userId)
        ? prev.filter((item) => item !== userId)
        : [...prev, userId]
    );
  }

  const filteredSkills = skillsCatalog.filter((s) =>
    s.name.toLowerCase().includes(skillSearch.trim().toLowerCase())
  );

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMsg("");

    const cleanTitle = title.trim();
    if (cleanTitle.length < 2) {
      setErrorMsg("Task title must be at least 2 characters.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const deadlineIso = deadline
        ? new Date(`${deadline}T23:59:59Z`).toISOString()
        : null;

      if (mode === "create") {
        const { error } = await supabase.rpc("create_project_task", {
          p_project_id: projectId,
          p_title: cleanTitle,
          p_description: description.trim() || null,
          p_priority: priority,
          p_deadline: deadlineIso,
          p_skill_ids: skillIds,
          p_assignee_ids: assigneeIds,
        });
        if (error) throw error;
        toast.success("Task created", "Added to To Do on the project Kanban board.");
      } else {
        const { error } = await supabase.rpc("update_project_task", {
          p_task_id: initialTask.id,
          p_title: cleanTitle,
          p_description: description.trim() || null,
          p_priority: priority,
          p_deadline: deadlineIso,
          p_skill_ids: skillIds,
        });
        if (error) throw error;
        toast.success("Task updated", "Task details and required skills saved.");
      }

      onClose?.();
      router.refresh();
    } catch (err) {
      setErrorMsg(err.message || "Could not save task.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === "create" ? "Create New Task" : "Edit Task"}
      description={
        mode === "create"
          ? "Define task requirements and review ranked member recommendations."
          : "Update task title, description, priority, deadline, or required skills."
      }
      maxWidth="max-w-3xl"
    >
      {errorMsg && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-[#DC2626]/30 bg-[#FEE2E2] px-3.5 py-2.5 text-sm text-[#B91C1C]"
        >
          {errorMsg}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-4 max-h-[75vh] overflow-y-auto pr-1"
        noValidate
      >
        <Input
          label="Task title"
          placeholder="e.g., Implement role capacity validation"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />

        <Textarea
          label="Description"
          rows={3}
          placeholder="Describe deliverables and acceptance criteria..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            options={PRIORITY_OPTIONS}
          />
          <Input
            label="Deadline (optional)"
            type="date"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-sm font-medium text-[#191B23]">
              Required Skills ({skillIds.length})
            </span>
            <input
              type="search"
              placeholder="Filter skills..."
              value={skillSearch}
              onChange={(e) => setSkillSearch(e.target.value)}
              className="h-7 rounded-md border border-[#E8E9EF] px-2 text-xs text-[#191B23]"
            />
          </div>
          <div className="max-h-28 overflow-y-auto rounded-lg border border-[#E8E9EF] bg-[#F8F9FC] p-2.5 flex flex-wrap gap-1.5">
            {filteredSkills.map((sk) => {
              const selected = skillIds.includes(sk.id);
              return (
                <button
                  key={sk.id}
                  type="button"
                  onClick={() => toggleSkill(sk.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    selected
                      ? "bg-[#7F5AF0] text-white"
                      : "bg-white text-[#717784] border border-[#E8E9EF] hover:text-[#191B23]"
                  }`}
                >
                  {sk.name}
                </button>
              );
            })}
          </div>
        </div>

        {mode === "create" && (
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[#7F5AF0]" aria-hidden="true" />
                <span className="text-sm font-medium text-[#191B23]">
                  Recommended Members ({assigneeIds.length} selected)
                </span>
              </div>
              <span className="text-[11px] text-[#717784]">
                50% Skills · 30% Verified Exp · 20% Reliability
              </span>
            </div>

            <div className="max-h-52 overflow-y-auto rounded-xl border border-[#E8E9EF] bg-[#F8F9FC] p-2.5 flex flex-col gap-2">
              {recommendations.map((rec) => {
                const selected = assigneeIds.includes(rec.user_id);
                const name = rec.profile?.full_name || "Member";

                return (
                  <button
                    key={rec.user_id}
                    type="button"
                    onClick={() => toggleAssignee(rec.user_id)}
                    className={`flex flex-col gap-1.5 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                      selected
                        ? "border-[#7F5AF0] bg-[#E9E5FF]/50"
                        : "border-[#E8E9EF] bg-white hover:border-[#7F5AF0]/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar src={rec.profile?.avatar_url} name={name} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[#191B23]">
                            {name}
                          </p>
                          <p className="truncate text-[11px] text-[#717784]">
                            {rec.roleTitle}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant="primary">{rec.score}% Match</Badge>
                        {selected && (
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#7F5AF0] text-white">
                            <Check className="h-3 w-3" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="text-[11px] text-[#717784]">
                      {rec.explanations.slice(0, 2).join(" ")}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-2 flex justify-end gap-2 border-t border-[#E8E9EF] pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{mode === "create" ? "Create Task" : "Save Changes"}</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}
