"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  ChevronDown,
  Globe,
  ImagePlus,
  LayoutGrid,
  Link2,
  Lock,
  Plus,
  Save,
  Search,
  Send,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  PROJECT_CATEGORIES,
  PROJECT_STATUS_OPTIONS,
  PROJECT_VISIBILITY_OPTIONS,
  slugifyTitle,
  validateCoverFile,
  validateProjectInput,
} from "@/lib/validations/project";
import { useToast } from "@/components/ui/Toast";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";

const PRESET_ROLE_TITLES = [
  "Frontend Developer",
  "Backend Developer",
  "Full-Stack Developer",
  "UI/UX Designer",
  "Mobile Developer",
  "AI / ML Engineer",
  "Data Analyst",
  "DevOps Engineer",
  "QA Engineer",
  "Product Manager",
  "Technical Writer",
];

const CUSTOM_ROLE_OPTION = "__custom__";

function createEmptyRole() {
  return {
    localKey: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    id: null,
    title: "Frontend Developer",
    useCustomTitle: false,
    description: "",
    openings: 1,
    is_open: true,
    filled: 0,
    requiredSkillIds: [],
    preferredSkillIds: [],
  };
}

function getCoverExt(mimeType) {
  if (mimeType === "image/png") return "png";
  if (mimeType === "image/webp") return "webp";
  return "jpg";
}

function SectionHeading({ number, title }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#7F5AF0] text-xs font-bold text-white">
        {number}
      </span>
      <h2 className="text-base font-bold text-[#191B23]">{title}</h2>
    </div>
  );
}

function SkillTagPicker({
  label,
  placeholder,
  skillsCatalog,
  selectedIds,
  onToggle,
  tone = "primary",
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const selectedSkills = useMemo(
    () => skillsCatalog.filter((s) => selectedIds.includes(s.id)),
    [skillsCatalog, selectedIds]
  );

  const availableOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return skillsCatalog
      .filter((s) => !selectedIds.includes(s.id))
      .filter((s) => !q || s.name.toLowerCase().includes(q))
      .slice(0, 12);
  }, [skillsCatalog, selectedIds, query]);

  const chipClasses =
    tone === "primary"
      ? "bg-[#E9E5FF] text-[#6B46E5] border border-[#D8CEFD]"
      : "bg-[#F8F9FC] text-[#191B23] border border-[#E8E9EF]";

  return (
    <div className="flex flex-col gap-2">
      <label className="text-xs font-semibold text-[#191B23]">{label}</label>
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#717784]"
          aria-hidden="true"
        />
        <input
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 160)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          className="h-9 w-full rounded-xl border border-[#E8E9EF] bg-white pl-9 pr-8 text-sm text-[#191B23] placeholder:text-[#717784] focus:border-[#7F5AF0] focus:outline-none focus:ring-2 focus:ring-[#7F5AF0]/15"
        />
        <ChevronDown
          className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-[#717784]"
          aria-hidden="true"
        />

        {open && (
          <div className="absolute z-20 mt-1.5 max-h-48 w-full overflow-y-auto rounded-xl border border-[#E8E9EF] bg-white p-1.5 shadow-lg">
            {availableOptions.length > 0 ? (
              availableOptions.map((skill) => (
                <button
                  key={skill.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onToggle(skill.id);
                    setQuery("");
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-[#191B23] hover:bg-[#F8F9FC] hover:text-[#6B46E5] cursor-pointer"
                >
                  <span>{skill.name}</span>
                  {skill.category && (
                    <span className="text-[11px] text-[#717784]">{skill.category}</span>
                  )}
                </button>
              ))
            ) : (
              <p className="px-2.5 py-2 text-xs text-[#717784]">
                {skillsCatalog.length === 0
                  ? "No skills configured."
                  : "No matching skills found."}
              </p>
            )}
          </div>
        )}
      </div>

      {selectedSkills.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {selectedSkills.map((skill) => (
            <button
              key={skill.id}
              type="button"
              onClick={() => onToggle(skill.id)}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition-opacity hover:opacity-85 cursor-pointer ${chipClasses}`}
            >
              <span>{skill.name}</span>
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProjectForm({
  mode = "create",
  userId,
  initialProject = null,
  initialRoles = [],
  skillsCatalog = [],
}) {
  const router = useRouter();
  const toast = useToast();
  const coverInputRef = useRef(null);

  const [form, setForm] = useState({
    title: initialProject?.title || "",
    short_description: initialProject?.short_description || "",
    description: initialProject?.description || "",
    category: initialProject?.category || PROJECT_CATEGORIES[0],
    visibility: initialProject?.visibility || "public",
    status: initialProject?.status || "open",
    repository_url: initialProject?.repository_url || "",
    demo_url: initialProject?.demo_url || "",
    start_date: initialProject?.start_date || "",
    target_completion_date: initialProject?.target_completion_date || "",
  });

  const [roles, setRoles] = useState(() => {
    if (initialRoles && initialRoles.length > 0) {
      return initialRoles.map((r) => ({
        localKey: r.id,
        id: r.id,
        title: r.title || "",
        useCustomTitle: Boolean(r.title && !PRESET_ROLE_TITLES.includes(r.title)),
        description: r.description || "",
        openings: r.openings || 1,
        is_open: r.is_open !== false,
        filled: r.filled || 0,
        requiredSkillIds: (r.requiredSkills || []).map((s) => s.id),
        preferredSkillIds: (r.preferredSkills || []).map((s) => s.id),
      }));
    }
    return [createEmptyRole()];
  });

  const [activeSkillRoleIndex, setActiveSkillRoleIndex] = useState(0);
  const [coverFile, setCoverFile] = useState(null);
  const [coverPreview, setCoverPreview] = useState(initialProject?.cover_image_url || "");
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);

  const safeSkillRoleIndex = Math.min(activeSkillRoleIndex, Math.max(roles.length - 1, 0));
  const activeRoleForSkills = roles[safeSkillRoleIndex] || roles[0];

  const totalPositions = useMemo(
    () => roles.reduce((sum, r) => sum + Number(r.openings || 0), 0),
    [roles]
  );
  const availablePositions = useMemo(
    () =>
      roles.reduce(
        (sum, r) =>
          r.is_open === false ? sum : sum + Math.max(0, Number(r.openings || 0) - Number(r.filled || 0)),
        0
      ),
    [roles]
  );

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  }

  function updateRoleField(index, field, value) {
    setRoles((prev) =>
      prev.map((role, idx) => (idx === index ? { ...role, [field]: value } : role))
    );
  }

  function handleRolePresetSelect(index, selectedValue) {
    setRoles((prev) =>
      prev.map((role, idx) => {
        if (idx !== index) return role;
        if (selectedValue === CUSTOM_ROLE_OPTION) {
          return {
            ...role,
            useCustomTitle: true,
            title: PRESET_ROLE_TITLES.includes(role.title) ? "" : role.title,
          };
        }
        return {
          ...role,
          useCustomTitle: false,
          title: selectedValue,
        };
      })
    );
  }

  function toggleRoleSkill(index, listField, skillId) {
    setRoles((prev) =>
      prev.map((role, idx) => {
        if (idx !== index) return role;
        const current = role[listField] || [];
        const otherField =
          listField === "requiredSkillIds" ? "preferredSkillIds" : "requiredSkillIds";
        const exists = current.includes(skillId);
        const nextList = exists
          ? current.filter((id) => id !== skillId)
          : [...current, skillId];
        // Avoid having the same skill in both required and preferred simultaneously.
        const nextOther = exists
          ? role[otherField]
          : (role[otherField] || []).filter((id) => id !== skillId);

        return {
          ...role,
          [listField]: nextList,
          [otherField]: nextOther,
        };
      })
    );
  }

  function handleCoverSelect(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const coverErr = validateCoverFile(file);
    if (coverErr) {
      toast.error("Invalid cover image", coverErr);
      event.target.value = "";
      return;
    }

    setCoverFile(file);
    setCoverPreview(URL.createObjectURL(file));
  }

  async function syncRoleSkills(supabase, roleId, requiredIds, preferredIds) {
    await supabase.from("project_role_skills").delete().eq("role_id", roleId);

    const rows = [
      ...requiredIds.map((skillId) => ({
        role_id: roleId,
        skill_id: skillId,
        requirement_type: "required",
      })),
      ...preferredIds.map((skillId) => ({
        role_id: roleId,
        skill_id: skillId,
        requirement_type: "preferred",
      })),
    ];

    if (rows.length > 0) {
      const { error } = await supabase.from("project_role_skills").insert(rows);
      if (error) throw error;
    }
  }

  async function uploadProjectCover(supabase, projectId) {
    if (!coverFile) return null;
    const ext = getCoverExt(coverFile.type);
    const path = `${projectId}/cover.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from("project-covers")
      .upload(path, coverFile, {
        cacheControl: "3600",
        upsert: true,
        contentType: coverFile.type,
      });

    if (uploadError) throw uploadError;

    const {
      data: { publicUrl },
    } = supabase.storage.from("project-covers").getPublicUrl(path);

    return `${publicUrl}?t=${Date.now()}`;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");

    const validation = validateProjectInput(form, roles);
    if (!validation.isValid) {
      setErrors(validation.errors);
      toast.error("Please fix form errors", "Check highlighted project or role fields.");
      return;
    }

    setErrors({});
    setSaving(true);

    try {
      const supabase = createClient();

      if (mode === "create") {
        const baseSlug = slugifyTitle(validation.sanitizedProject.title);
        const suffix = Math.random().toString(36).slice(2, 6);
        let targetSlug = baseSlug;

        let createdProject = null;
        for (let attempt = 0; attempt < 2; attempt += 1) {
          const { data, error } = await supabase
            .from("projects")
            .insert({
              owner_id: userId,
              slug: targetSlug,
              ...validation.sanitizedProject,
            })
            .select("id, slug")
            .single();

          if (!error) {
            createdProject = data;
            break;
          }

          if (error.code === "23505" && attempt === 0) {
            targetSlug = `${baseSlug}-${suffix}`;
            continue;
          }
          throw error;
        }

        if (coverFile) {
          const coverUrl = await uploadProjectCover(supabase, createdProject.id);
          await supabase
            .from("projects")
            .update({ cover_image_url: coverUrl })
            .eq("id", createdProject.id);
        }

        for (const role of validation.cleanedRoles) {
          const { data: insertedRole, error: roleError } = await supabase
            .from("project_roles")
            .insert({
              project_id: createdProject.id,
              title: role.title,
              description: role.description,
              openings: role.openings,
              is_open: role.is_open,
            })
            .select("id")
            .single();

          if (roleError) throw roleError;

          await syncRoleSkills(
            supabase,
            insertedRole.id,
            role.requiredSkillIds,
            role.preferredSkillIds
          );
        }

        toast.success("Project created", "Your project and recruitment roles are live.");
        router.push(`/projects/${createdProject.slug}`);
        router.refresh();
        return;
      }

      // Edit mode
      let nextCoverUrl = initialProject?.cover_image_url || null;
      if (coverFile) {
        nextCoverUrl = await uploadProjectCover(supabase, initialProject.id);
      }

      const { error: updateErr } = await supabase
        .from("projects")
        .update({
          ...validation.sanitizedProject,
          cover_image_url: nextCoverUrl,
        })
        .eq("id", initialProject.id);

      if (updateErr) throw updateErr;

      for (const role of validation.cleanedRoles) {
        if (role.id) {
          // Existing role openings & recruitment status must go through transactional RPC.
          const { error: rpcError } = await supabase.rpc("update_project_role", {
            p_role_id: role.id,
            p_openings: role.openings,
            p_is_open: role.is_open,
          });
          if (rpcError) throw rpcError;

          await syncRoleSkills(
            supabase,
            role.id,
            role.requiredSkillIds,
            role.preferredSkillIds
          );
        } else {
          const { data: insertedRole, error: insertRoleErr } = await supabase
            .from("project_roles")
            .insert({
              project_id: initialProject.id,
              title: role.title,
              description: role.description,
              openings: role.openings,
              is_open: role.is_open,
            })
            .select("id")
            .single();

          if (insertRoleErr) throw insertRoleErr;

          await syncRoleSkills(
            supabase,
            insertedRole.id,
            role.requiredSkillIds,
            role.preferredSkillIds
          );
        }
      }

      toast.success("Project updated", "Project details and role openings saved.");
      router.push(`/projects/${initialProject.slug}`);
      router.refresh();
    } catch (err) {
      setServerError(err.message || "Could not save project.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-2xl border border-[#E8E9EF] bg-white p-5 sm:p-8 shadow-sm"
    >
      {serverError && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-[#DC2626]/30 bg-[#FEE2E2] px-4 py-3 text-sm text-[#B91C1C]"
        >
          {serverError}
        </div>
      )}

      {/* 1. Basic Information */}
      <section aria-labelledby="section-basic-info">
        <SectionHeading number={1} title="Basic Information" />

        <div className="mt-5 flex flex-col gap-5">
          <div>
            <label
              htmlFor="project-title"
              className="mb-1.5 block text-xs font-semibold text-[#191B23]"
            >
              Project Title <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="project-title"
              name="title"
              type="text"
              value={form.title}
              onChange={(e) => updateField("title", e.target.value)}
              placeholder="Enter project title..."
              className={`h-10 w-full rounded-xl border bg-white px-3.5 text-sm text-[#191B23] placeholder:text-[#717784] focus:outline-none focus:ring-2 ${
                errors.title
                  ? "border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/15"
                  : "border-[#E8E9EF] focus:border-[#7F5AF0] focus:ring-[#7F5AF0]/15"
              }`}
              required
            />
            {errors.title && (
              <p className="mt-1 text-xs text-[#DC2626]">{errors.title}</p>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="project-short-desc"
                className="text-xs font-semibold text-[#191B23]"
              >
                Short Description
              </label>
              <span className="text-[11px] font-medium text-[#717784]">
                {form.short_description.length} / 200
              </span>
            </div>
            <input
              id="project-short-desc"
              name="short_description"
              type="text"
              maxLength={200}
              value={form.short_description}
              onChange={(e) => updateField("short_description", e.target.value)}
              placeholder="Add a brief description of your project... (max 200 characters)"
              className={`h-10 w-full rounded-xl border bg-white px-3.5 text-sm text-[#191B23] placeholder:text-[#717784] focus:outline-none focus:ring-2 ${
                errors.short_description
                  ? "border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/15"
                  : "border-[#E8E9EF] focus:border-[#7F5AF0] focus:ring-[#7F5AF0]/15"
              }`}
            />
            {errors.short_description && (
              <p className="mt-1 text-xs text-[#DC2626]">{errors.short_description}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="project-description"
              className="mb-1.5 block text-xs font-semibold text-[#191B23]"
            >
              Detailed Description <span className="text-[#DC2626]">*</span>
            </label>
            <textarea
              id="project-description"
              name="description"
              rows={5}
              value={form.description}
              onChange={(e) => updateField("description", e.target.value)}
              placeholder="Describe your project in detail — goals, objectives, architecture, and expected outcomes..."
              className={`w-full rounded-xl border bg-white p-3.5 text-sm text-[#191B23] placeholder:text-[#717784] focus:outline-none focus:ring-2 ${
                errors.description
                  ? "border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/15"
                  : "border-[#E8E9EF] focus:border-[#7F5AF0] focus:ring-[#7F5AF0]/15"
              }`}
              required
            />
            {errors.description && (
              <p className="mt-1 text-xs text-[#DC2626]">{errors.description}</p>
            )}
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="project-category"
                className="mb-1.5 block text-xs font-semibold text-[#191B23]"
              >
                Project Category <span className="text-[#DC2626]">*</span>
              </label>
              <div className="relative">
                <LayoutGrid
                  className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#717784]"
                  aria-hidden="true"
                />
                <select
                  id="project-category"
                  name="category"
                  value={form.category}
                  onChange={(e) => updateField("category", e.target.value)}
                  className="h-10 w-full appearance-none rounded-xl border border-[#E8E9EF] bg-white pl-9 pr-9 text-sm text-[#191B23] focus:border-[#7F5AF0] focus:outline-none focus:ring-2 focus:ring-[#7F5AF0]/15 cursor-pointer"
                >
                  {PROJECT_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-[#717784]"
                  aria-hidden="true"
                />
              </div>
              {errors.category && (
                <p className="mt-1 text-xs text-[#DC2626]">{errors.category}</p>
              )}
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-[#191B23]">
                Project Thumbnail
              </p>
              <input
                ref={coverInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleCoverSelect}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => coverInputRef.current?.click()}
                className="flex min-h-[104px] w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#D8CEFD] bg-[#FAF8FF] px-4 py-3 text-center transition-colors hover:border-[#7F5AF0] hover:bg-[#F5F2FF] cursor-pointer"
              >
                {coverPreview ? (
                  <div className="flex w-full items-center gap-3 text-left">
                    <img
                      src={coverPreview}
                      alt="Project thumbnail preview"
                      className="h-16 w-24 shrink-0 rounded-lg border border-[#E8E9EF] object-cover"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#6B46E5]">
                        Click to replace thumbnail
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#717784]">
                        PNG, JPG, WebP up to 3MB
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    <ImagePlus className="h-5 w-5 text-[#7F5AF0]" aria-hidden="true" />
                    <span className="mt-1.5 text-xs font-medium text-[#191B23]">
                      Click to upload thumbnail image
                    </span>
                    <span className="mt-0.5 text-[11px] text-[#717784]">
                      PNG, JPG, WebP up to 3MB
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Technical Requirements */}
      <section className="mt-8 border-t border-[#E8E9EF] pt-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionHeading number={2} title="Technical Requirements" />
          {roles.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-[#717784]">For role:</span>
              {roles.map((role, idx) => (
                <button
                  key={role.localKey}
                  type="button"
                  onClick={() => setActiveSkillRoleIndex(idx)}
                  className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    idx === safeSkillRoleIndex
                      ? "bg-[#7F5AF0] text-white"
                      : "bg-[#F8F9FC] text-[#717784] border border-[#E8E9EF] hover:text-[#191B23]"
                  }`}
                >
                  {role.title || `Role #${idx + 1}`}
                </button>
              ))}
            </div>
          )}
        </div>

        {activeRoleForSkills && (
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <SkillTagPicker
              label={`Required Skills (${activeRoleForSkills.requiredSkillIds.length})`}
              placeholder="Search and select required skills..."
              skillsCatalog={skillsCatalog}
              selectedIds={activeRoleForSkills.requiredSkillIds}
              onToggle={(skillId) =>
                toggleRoleSkill(safeSkillRoleIndex, "requiredSkillIds", skillId)
              }
              tone="primary"
            />

            <SkillTagPicker
              label={`Preferred Skills (Optional) (${activeRoleForSkills.preferredSkillIds.length})`}
              placeholder="Search optional tools or nice-to-have skills..."
              skillsCatalog={skillsCatalog}
              selectedIds={activeRoleForSkills.preferredSkillIds}
              onToggle={(skillId) =>
                toggleRoleSkill(safeSkillRoleIndex, "preferredSkillIds", skillId)
              }
              tone="neutral"
            />
          </div>
        )}
      </section>

      {/* 3. Team Configuration */}
      <section className="mt-8 border-t border-[#E8E9EF] pt-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionHeading number={3} title="Team Configuration" />
          <button
            type="button"
            onClick={() => setRoles((prev) => [...prev, createEmptyRole()])}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#D8CEFD] bg-[#F5F2FF] px-3 text-xs font-semibold text-[#6B46E5] hover:bg-[#E9E5FF] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Role</span>
          </button>
        </div>

        {/* Summary & Visibility Row matching Design 3 */}
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-[#E8E9EF] bg-[#F8F9FC] px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-[#717784]">Total Role Openings</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-[#191B23]">
              <Users className="h-4 w-4 text-[#7F5AF0]" aria-hidden="true" />
              <span>
                {totalPositions} {totalPositions === 1 ? "position" : "positions"}
              </span>
            </p>
          </div>

          <div className="rounded-xl border border-[#E8E9EF] bg-[#F8F9FC] px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-[#717784]">Available Positions</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-[#191B23]">
              <Users className="h-4 w-4 text-[#7F5AF0]" aria-hidden="true" />
              <span>
                {availablePositions} {availablePositions === 1 ? "open spot" : "open spots"}
              </span>
            </p>
          </div>

          <div>
            <label
              htmlFor="project-visibility"
              className="mb-1 block text-xs font-semibold text-[#191B23]"
            >
              Visibility
            </label>
            <div className="relative">
              {form.visibility === "private" ? (
                <Lock
                  className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#717784]"
                  aria-hidden="true"
                />
              ) : (
                <Globe
                  className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#717784]"
                  aria-hidden="true"
                />
              )}
              <select
                id="project-visibility"
                name="visibility"
                value={form.visibility}
                onChange={(e) => updateField("visibility", e.target.value)}
                className="h-9 w-full appearance-none rounded-xl border border-[#E8E9EF] bg-white pl-9 pr-8 text-sm font-medium text-[#191B23] focus:border-[#7F5AF0] focus:outline-none focus:ring-2 focus:ring-[#7F5AF0]/15 cursor-pointer"
              >
                {PROJECT_VISIBILITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.value === "public" ? "Public" : "Private"}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-[#717784]"
                aria-hidden="true"
              />
            </div>
            <p className="mt-1 text-[11px] text-[#717784]">
              {form.visibility === "public"
                ? "Everyone can discover this project"
                : "Only owner and project members can view"}
            </p>
          </div>
        </div>

        {/* Project Status selector (useful on edit & creation without clutter) */}
        {mode === "edit" && (
          <div className="mt-4 max-w-xs">
            <label
              htmlFor="project-status"
              className="mb-1 block text-xs font-semibold text-[#191B23]"
            >
              Project Status
            </label>
            <select
              id="project-status"
              name="status"
              value={form.status}
              onChange={(e) => updateField("status", e.target.value)}
              className="h-9 w-full rounded-xl border border-[#E8E9EF] bg-white px-3 text-sm text-[#191B23] focus:border-[#7F5AF0] focus:outline-none cursor-pointer"
            >
              {PROJECT_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Role & People Selection Rows */}
        <div className="mt-5 flex flex-col gap-3">
          {roles.map((role, index) => {
            const roleErr = errors.roles?.[index] || {};
            const isExisting = Boolean(role.id);
            const minPeople = Math.max(role.filled || 1, 1);
            const maxPeopleOption = Math.max(10, Number(role.openings || 1));
            const peopleOptions = Array.from(
              { length: maxPeopleOption - minPeople + 1 },
              (_, i) => minPeople + i
            );

            const selectValue = role.useCustomTitle
              ? CUSTOM_ROLE_OPTION
              : PRESET_ROLE_TITLES.includes(role.title)
                ? role.title
                : CUSTOM_ROLE_OPTION;

            return (
              <div
                key={role.localKey}
                className="rounded-xl border border-[#E8E9EF] bg-[#F8F9FC] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E8E9EF]">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-[#717784]">
                      Role {index + 1}
                    </span>
                    {isExisting && (
                      <Badge variant="primary">
                        {role.filled} / {role.openings} filled
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#191B23] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={role.is_open}
                        onChange={(e) =>
                          updateRoleField(index, "is_open", e.target.checked)
                        }
                        className="h-4 w-4 rounded border-[#E8E9EF] accent-[#7F5AF0]"
                      />
                      <span>Accepting applications</span>
                    </label>

                    {!isExisting && roles.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setRoles((prev) => prev.filter((_, i) => i !== index))
                        }
                        aria-label="Remove role"
                        className="rounded-lg p-1 text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-7">
                    <label className="mb-1 block text-xs font-semibold text-[#191B23]">
                      Select Role <span className="text-[#DC2626]">*</span>
                    </label>
                    {isExisting ? (
                      <input
                        type="text"
                        value={role.title}
                        disabled
                        className="h-9 w-full rounded-xl border border-[#E8E9EF] bg-white/70 px-3 text-sm text-[#717784]"
                      />
                    ) : (
                      <div className="flex flex-col gap-2">
                        <div className="relative">
                          <select
                            value={selectValue}
                            onChange={(e) => handleRolePresetSelect(index, e.target.value)}
                            className="h-9 w-full appearance-none rounded-xl border border-[#E8E9EF] bg-white px-3 pr-8 text-sm text-[#191B23] focus:border-[#7F5AF0] focus:outline-none focus:ring-2 focus:ring-[#7F5AF0]/15 cursor-pointer"
                          >
                            {PRESET_ROLE_TITLES.map((preset) => (
                              <option key={preset} value={preset}>
                                {preset}
                              </option>
                            ))}
                            <option value={CUSTOM_ROLE_OPTION}>Custom Role...</option>
                          </select>
                          <ChevronDown
                            className="pointer-events-none absolute right-2.5 top-2.5 h-4 w-4 text-[#717784]"
                            aria-hidden="true"
                          />
                        </div>

                        {role.useCustomTitle && (
                          <input
                            type="text"
                            value={role.title}
                            onChange={(e) => updateRoleField(index, "title", e.target.value)}
                            placeholder="Enter custom role title..."
                            className="h-9 w-full rounded-xl border border-[#E8E9EF] bg-white px-3 text-sm text-[#191B23] placeholder:text-[#717784] focus:border-[#7F5AF0] focus:outline-none"
                          />
                        )}
                      </div>
                    )}
                    {roleErr.title && (
                      <p className="mt-1 text-xs text-[#DC2626]">{roleErr.title}</p>
                    )}
                  </div>

                  <div className="sm:col-span-5">
                    <label className="mb-1 block text-xs font-semibold text-[#191B23]">
                      No. of People <span className="text-[#DC2626]">*</span>
                    </label>
                    <div className="relative">
                      <Users
                        className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#717784]"
                        aria-hidden="true"
                      />
                      <select
                        value={role.openings}
                        onChange={(e) =>
                          updateRoleField(index, "openings", Number(e.target.value))
                        }
                        className="h-9 w-full appearance-none rounded-xl border border-[#E8E9EF] bg-white pl-9 pr-8 text-sm text-[#191B23] focus:border-[#7F5AF0] focus:outline-none focus:ring-2 focus:ring-[#7F5AF0]/15 cursor-pointer"
                      >
                        {peopleOptions.map((count) => (
                          <option key={count} value={count}>
                            {count} {count === 1 ? "person" : "people"}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="pointer-events-none absolute right-2.5 top-2.5 h-4 w-4 text-[#717784]"
                        aria-hidden="true"
                      />
                    </div>
                    {roleErr.openings && (
                      <p className="mt-1 text-xs text-[#DC2626]">{roleErr.openings}</p>
                    )}
                  </div>
                </div>

                <div className="mt-3">
                  <input
                    type="text"
                    value={role.description}
                    disabled={isExisting}
                    onChange={(e) => updateRoleField(index, "description", e.target.value)}
                    placeholder="Brief role responsibilities (optional)..."
                    className="h-9 w-full rounded-xl border border-[#E8E9EF] bg-white px-3 text-xs text-[#191B23] placeholder:text-[#717784] focus:border-[#7F5AF0] focus:outline-none disabled:bg-white/60 disabled:text-[#717784]"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Project Timeline */}
      <section className="mt-8 border-t border-[#E8E9EF] pt-7">
        <SectionHeading number={4} title="Project Timeline" />

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="project-start-date"
              className="mb-1.5 block text-xs font-semibold text-[#191B23]"
            >
              Start Date
            </label>
            <div className="relative">
              <Calendar
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#717784]"
                aria-hidden="true"
              />
              <input
                id="project-start-date"
                name="start_date"
                type="date"
                value={form.start_date}
                onChange={(e) => updateField("start_date", e.target.value)}
                className="h-10 w-full rounded-xl border border-[#E8E9EF] bg-white pl-9 pr-3 text-sm text-[#191B23] focus:border-[#7F5AF0] focus:outline-none focus:ring-2 focus:ring-[#7F5AF0]/15"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="project-target-date"
              className="mb-1.5 block text-xs font-semibold text-[#191B23]"
            >
              Expected Completion Date
            </label>
            <div className="relative">
              <Calendar
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#717784]"
                aria-hidden="true"
              />
              <input
                id="project-target-date"
                name="target_completion_date"
                type="date"
                value={form.target_completion_date}
                onChange={(e) => updateField("target_completion_date", e.target.value)}
                className={`h-10 w-full rounded-xl border bg-white pl-9 pr-3 text-sm text-[#191B23] focus:outline-none focus:ring-2 ${
                  errors.target_completion_date
                    ? "border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/15"
                    : "border-[#E8E9EF] focus:border-[#7F5AF0] focus:ring-[#7F5AF0]/15"
                }`}
              />
            </div>
            {errors.target_completion_date && (
              <p className="mt-1 text-xs text-[#DC2626]">
                {errors.target_completion_date}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* 5. Additional Information */}
      <section className="mt-8 border-t border-[#E8E9EF] pt-7">
        <SectionHeading number={5} title="Additional Information" />

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="project-repo-url"
              className="mb-1.5 block text-xs font-semibold text-[#191B23]"
            >
              External Repository URL <span className="font-normal text-[#717784]">(Optional)</span>
            </label>
            <div className="relative">
              <Link2
                className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#717784]"
                aria-hidden="true"
              />
              <input
                id="project-repo-url"
                name="repository_url"
                type="url"
                value={form.repository_url}
                onChange={(e) => updateField("repository_url", e.target.value)}
                placeholder="https://github.com/username/repo"
                className={`h-10 w-full rounded-xl border bg-white pl-9 pr-3 text-sm text-[#191B23] placeholder:text-[#717784] focus:outline-none focus:ring-2 ${
                  errors.repository_url
                    ? "border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/15"
                    : "border-[#E8E9EF] focus:border-[#7F5AF0] focus:ring-[#7F5AF0]/15"
                }`}
              />
            </div>
            {errors.repository_url && (
              <p className="mt-1 text-xs text-[#DC2626]">{errors.repository_url}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="project-demo-url"
              className="mb-1.5 block text-xs font-semibold text-[#191B23]"
            >
              Demo URL <span className="font-normal text-[#717784]">(Optional)</span>
            </label>
            <div className="relative">
              <Link2
                className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#717784]"
                aria-hidden="true"
              />
              <input
                id="project-demo-url"
                name="demo_url"
                type="url"
                value={form.demo_url}
                onChange={(e) => updateField("demo_url", e.target.value)}
                placeholder="https://yourproject.com"
                className={`h-10 w-full rounded-xl border bg-white pl-9 pr-3 text-sm text-[#191B23] placeholder:text-[#717784] focus:outline-none focus:ring-2 ${
                  errors.demo_url
                    ? "border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/15"
                    : "border-[#E8E9EF] focus:border-[#7F5AF0] focus:ring-[#7F5AF0]/15"
                }`}
              />
            </div>
            {errors.demo_url && (
              <p className="mt-1 text-xs text-[#DC2626]">{errors.demo_url}</p>
            )}
          </div>
        </div>
      </section>

      {/* Bottom Action Bar */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#E8E9EF] pt-6">
        <Link
          href={
            mode === "edit" && initialProject?.slug
              ? `/projects/${initialProject.slug}`
              : "/projects"
          }
          className="inline-flex h-10 items-center rounded-xl border border-[#E8E9EF] bg-white px-5 text-sm font-medium text-[#191B23] hover:bg-[#F8F9FC]"
        >
          Cancel
        </Link>

        <Button type="submit" loading={saving} className="rounded-xl px-5">
          {mode === "create" ? (
            <Send className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Save className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{mode === "create" ? "Publish Project" : "Save Changes"}</span>
        </Button>
      </div>
    </form>
  );
}
