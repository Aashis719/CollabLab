"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Info, Plus, Search, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { PROFICIENCY_OPTIONS } from "@/lib/validations/profile";
import { useToast } from "@/components/ui/Toast";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import EmptyState from "@/components/ui/EmptyState";

const SKILL_CATEGORIES = [
  "Frontend",
  "Backend",
  "Database",
  "Design",
  "Mobile",
  "Data & AI",
  "DevOps & Cloud",
  "QA & Testing",
  "Product",
  "Content",
  "Other",
];

export default function SkillManager({ userId, initialSkills = [], initialCatalog = [] }) {
  const router = useRouter();
  const toast = useToast();

  const [skills, setSkills] = useState(initialSkills);
  const [catalog, setCatalog] = useState(initialCatalog);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSkillId, setSelectedSkillId] = useState("");
  const [proficiency, setProficiency] = useState("intermediate");
  const [adding, setAdding] = useState(false);

  const [customName, setCustomName] = useState("");
  const [customCategory, setCustomCategory] = useState("Frontend");
  const [customProficiency, setCustomProficiency] = useState("intermediate");
  const [addingCustom, setAddingCustom] = useState(false);

  const [busySkillId, setBusySkillId] = useState(null);

  const addedIds = useMemo(
    () => new Set(skills.map((item) => item.skill_id)),
    [skills]
  );

  const availableCatalog = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return catalog.filter((item) => {
      if (addedIds.has(item.id)) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.category || "").toLowerCase().includes(q)
      );
    });
  }, [catalog, addedIds, searchTerm]);

  async function addSkillToProfile(skillRecord, level) {
    const supabase = createClient();
    const { error } = await supabase.from("profile_skills").insert({
      profile_id: userId,
      skill_id: skillRecord.id,
      proficiency: level,
    });

    if (error) {
      if (error.code === "23505") {
        toast.info("Already added", `${skillRecord.name} is already on your profile.`);
        return;
      }
      throw error;
    }

    setSkills((prev) => [
      ...prev,
      {
        skill_id: skillRecord.id,
        proficiency: level,
        name: skillRecord.name,
        category: skillRecord.category || "General",
      },
    ]);
  }

  async function handleAddExisting(event) {
    event.preventDefault();
    const targetId = selectedSkillId || availableCatalog[0]?.id;
    if (!targetId) {
      toast.error("Select a skill", "Choose a skill from the list or add a custom skill below.");
      return;
    }

    const record = catalog.find((item) => item.id === targetId);
    if (!record) return;

    setAdding(true);
    try {
      await addSkillToProfile(record, proficiency);
      setSelectedSkillId("");
      toast.success("Skill added", `${record.name} added to your declared skills.`);
      router.refresh();
    } catch (err) {
      toast.error("Could not add skill", err.message || "Please try again.");
    } finally {
      setAdding(false);
    }
  }

  async function handleAddCustom(event) {
    event.preventDefault();
    const trimmed = customName.trim();
    if (trimmed.length < 2) {
      toast.error("Invalid skill", "Skill name must be at least 2 characters.");
      return;
    }

    setAddingCustom(true);
    try {
      const supabase = createClient();
      const { data: createdSkill, error: rpcError } = await supabase.rpc(
        "get_or_create_skill",
        {
          p_name: trimmed,
          p_category: customCategory,
        }
      );

      if (rpcError) throw rpcError;

      setCatalog((prev) => {
        if (prev.some((s) => s.id === createdSkill.id)) return prev;
        return [...prev, createdSkill].sort((a, b) => a.name.localeCompare(b.name));
      });

      await addSkillToProfile(createdSkill, customProficiency);
      setCustomName("");
      toast.success("Skill added", `${createdSkill.name} added to your declared skills.`);
      router.refresh();
    } catch (err) {
      toast.error("Could not add custom skill", err.message || "Please try again.");
    } finally {
      setAddingCustom(false);
    }
  }

  async function handleProficiencyChange(skillId, nextLevel) {
    setBusySkillId(skillId);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("profile_skills")
        .update({ proficiency: nextLevel })
        .eq("profile_id", userId)
        .eq("skill_id", skillId);

      if (error) throw error;

      setSkills((prev) =>
        prev.map((item) =>
          item.skill_id === skillId ? { ...item, proficiency: nextLevel } : item
        )
      );
      toast.success("Proficiency updated");
      router.refresh();
    } catch (err) {
      toast.error("Update failed", err.message || "Could not update proficiency.");
    } finally {
      setBusySkillId(null);
    }
  }

  async function handleRemove(skillId, skillName) {
    setBusySkillId(skillId);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("profile_skills")
        .delete()
        .eq("profile_id", userId)
        .eq("skill_id", skillId);

      if (error) throw error;

      setSkills((prev) => prev.filter((item) => item.skill_id !== skillId));
      toast.success("Skill removed", `${skillName} was removed from your profile.`);
      router.refresh();
    } catch (err) {
      toast.error("Remove failed", err.message || "Could not remove skill.");
    } finally {
      setBusySkillId(null);
    }
  }

  return (
    <Card>
      <div className="border-b border-[#E8E9EF] pb-4">
        <h2 className="text-lg font-semibold text-[#191B23]">Self-Declared Skills</h2>
        <p className="mt-1 text-xs text-[#717784]">
          Highlight tools and technologies you know. Self-declared skills remain separate
          from verified experience earned through approved project tasks.
        </p>
      </div>

      <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-[#7F5AF0]/20 bg-[#E9E5FF]/50 px-3.5 py-2.5 text-xs text-[#191B23]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#7F5AF0]" aria-hidden="true" />
        <span>
          Verified work experience is generated automatically only when a project owner
          approves your completed task submissions.
        </span>
      </div>

      {/* Add from catalog */}
      <form onSubmit={handleAddExisting} className="mt-5 flex flex-col gap-3">
        <div className="grid gap-3 sm:grid-cols-12">
          <div className="relative sm:col-span-4">
            <Input
              label="Filter catalog"
              placeholder="Search skills..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              inputClassName="pl-9"
            />
            <Search
              className="pointer-events-none absolute left-3 top-[38px] h-4 w-4 text-[#717784]"
              aria-hidden="true"
            />
          </div>

          <div className="sm:col-span-4">
            <Select
              label="Skill"
              value={selectedSkillId || availableCatalog[0]?.id || ""}
              onChange={(e) => setSelectedSkillId(e.target.value)}
              disabled={availableCatalog.length === 0}
            >
              {availableCatalog.length === 0 ? (
                <option value="">No matching skills left</option>
              ) : (
                availableCatalog.map((skill) => (
                  <option key={skill.id} value={skill.id}>
                    {skill.name} ({skill.category})
                  </option>
                ))
              )}
            </Select>
          </div>

          <div className="sm:col-span-2">
            <Select
              label="Proficiency"
              value={proficiency}
              onChange={(e) => setProficiency(e.target.value)}
              options={PROFICIENCY_OPTIONS}
            />
          </div>

          <div className="flex items-end sm:col-span-2">
            <Button
              type="submit"
              loading={adding}
              disabled={availableCatalog.length === 0}
              className="w-full"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add</span>
            </Button>
          </div>
        </div>
      </form>

      {/* Add custom skill */}
      <form
        onSubmit={handleAddCustom}
        className="mt-5 rounded-xl border border-[#E8E9EF] bg-[#F8F9FC] p-4"
      >
        <p className="text-xs font-semibold text-[#191B23]">
          Can&apos;t find a skill? Add it to the catalog
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <Input
              label="Skill name"
              placeholder="e.g., Three.js"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
            />
          </div>
          <div className="sm:col-span-3">
            <Select
              label="Category"
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value)}
              options={SKILL_CATEGORIES.map((c) => ({ value: c, label: c }))}
            />
          </div>
          <div className="sm:col-span-2">
            <Select
              label="Level"
              value={customProficiency}
              onChange={(e) => setCustomProficiency(e.target.value)}
              options={PROFICIENCY_OPTIONS}
            />
          </div>
          <div className="flex items-end sm:col-span-2">
            <Button
              type="submit"
              variant="secondary"
              loading={addingCustom}
              className="w-full"
            >
              Add Skill
            </Button>
          </div>
        </div>
      </form>

      {/* Current declared skills */}
      <div className="mt-6">
        <h3 className="mb-3 text-sm font-semibold text-[#191B23]">
          Your Skills ({skills.length})
        </h3>

        {skills.length === 0 ? (
          <EmptyState
            title="No skills added yet"
            description="Add your self-declared skills above so project owners and recommendations can match you to relevant work."
          />
        ) : (
          <div className="divide-y divide-[#E8E9EF] rounded-xl border border-[#E8E9EF]">
            {skills.map((item) => (
              <div
                key={item.skill_id}
                className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-sm font-medium text-[#191B23]">
                    {item.name}
                  </span>
                  <Badge variant="neutral">{item.category}</Badge>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    aria-label={`Proficiency for ${item.name}`}
                    value={item.proficiency}
                    disabled={busySkillId === item.skill_id}
                    onChange={(e) =>
                      handleProficiencyChange(item.skill_id, e.target.value)
                    }
                    className="h-8 rounded-lg border border-[#E8E9EF] bg-white px-2.5 text-xs font-medium text-[#191B23]"
                  >
                    {PROFICIENCY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busySkillId === item.skill_id}
                    onClick={() => handleRemove(item.skill_id, item.name)}
                    aria-label={`Remove ${item.name}`}
                  >
                    <Trash2 className="h-4 w-4 text-[#DC2626]" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}
