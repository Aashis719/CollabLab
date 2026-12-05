import { validateOptionalHttpUrl } from "@/lib/validations/profile";

export const PROJECT_CATEGORIES = [
  "Web Development",
  "Mobile App",
  "AI / ML",
  "UI/UX Design",
  "Data Science",
  "DevOps & Cloud",
  "Game Development",
  "Hardware / IoT",
  "Research",
  "Other",
];

export const PROJECT_STATUS_OPTIONS = [
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In Progress" },
  { value: "completed", label: "Completed" },
  { value: "archived", label: "Archived" },
];

export const PROJECT_VISIBILITY_OPTIONS = [
  { value: "public", label: "Public — discoverable by everyone" },
  { value: "private", label: "Private — owner and members only" },
];

export const ALLOWED_COVER_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_COVER_BYTES = 3 * 1024 * 1024; // 3 MB

export function slugifyTitle(title) {
  const base = String(title || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base || "project";
}

export function validateCoverFile(file) {
  if (!file) return null;
  if (!ALLOWED_COVER_TYPES.includes(file.type)) {
    return "Cover image must be JPG, PNG, or WebP.";
  }
  if (file.size > MAX_COVER_BYTES) {
    return "Cover image must be 3 MB or smaller.";
  }
  return null;
}

export function validateProjectInput(input, roles = []) {
  const errors = {};

  const title = String(input.title || "").trim();
  if (title.length < 3 || title.length > 100) {
    errors.title = "Project title must be between 3 and 100 characters.";
  }

  const shortDescription = String(input.short_description || "").trim();
  if (shortDescription.length > 200) {
    errors.short_description = "Short description cannot exceed 200 characters.";
  }

  const description = String(input.description || "").trim();
  if (description.length < 20) {
    errors.description = "Full description must be at least 20 characters.";
  }

  const category = String(input.category || "").trim();
  if (!category) {
    errors.category = "Select a project category.";
  }

  const visibility = input.visibility === "private" ? "private" : "public";
  const allowedStatuses = ["open", "in_progress", "completed", "archived"];
  const status = allowedStatuses.includes(input.status) ? input.status : "open";

  const repoCheck = validateOptionalHttpUrl(input.repository_url, "GitHub repository URL");
  if (!repoCheck.valid) errors.repository_url = repoCheck.error;

  const demoCheck = validateOptionalHttpUrl(input.demo_url, "Demo URL");
  if (!demoCheck.valid) errors.demo_url = demoCheck.error;

  const startDate = input.start_date ? String(input.start_date).trim() : null;
  const targetDate = input.target_completion_date
    ? String(input.target_completion_date).trim()
    : null;

  if (startDate && targetDate && targetDate < startDate) {
    errors.target_completion_date =
      "Target completion date cannot be earlier than start date.";
  }

  const roleErrors = [];
  const cleanedRoles = roles.map((role, index) => {
    const roleTitle = String(role.title || "").trim();
    const roleDesc = String(role.description || "").trim();
    const openings = Number(role.openings || 1);
    const isOpen = role.is_open !== false;

    const itemErrors = {};
    if (roleTitle.length < 2) {
      itemErrors.title = "Role title is required (min 2 chars).";
    }
    if (!Number.isInteger(openings) || openings < 1 || openings > 50) {
      itemErrors.openings = "Openings must be an integer between 1 and 50.";
    }
    if (role.filled && openings < role.filled) {
      itemErrors.openings = `Openings cannot be lower than ${role.filled} active members.`;
    }
    if (Object.keys(itemErrors).length > 0) {
      roleErrors[index] = itemErrors;
    }

    return {
      id: role.id || null,
      title: roleTitle,
      description: roleDesc || null,
      openings,
      is_open: isOpen,
      requiredSkillIds: Array.isArray(role.requiredSkillIds) ? role.requiredSkillIds : [],
      preferredSkillIds: Array.isArray(role.preferredSkillIds) ? role.preferredSkillIds : [],
    };
  });

  if (roleErrors.some(Boolean)) {
    errors.roles = roleErrors;
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitizedProject: {
      title,
      short_description: shortDescription || null,
      description,
      category,
      visibility,
      status,
      repository_url: repoCheck.value ?? null,
      demo_url: demoCheck.value ?? null,
      start_date: startDate || null,
      target_completion_date: targetDate || null,
    },
    cleanedRoles,
  };
}
