import { validateOptionalHttpUrl } from "@/lib/validations/profile";

export const ALLOWED_RESUME_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

export const MAX_RESUME_BYTES = 5 * 1024 * 1024; // 5 MB

export function sanitizeFileName(name) {
  return String(name || "resume.pdf")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64) || "resume.pdf";
}

export function validateResumeFile(file) {
  if (!file) {
    return "Please upload your CV or resume (PDF, DOC, or DOCX).";
  }

  const fileName = String(file.name || "").toLowerCase();
  const hasValidExtension =
    fileName.endsWith(".pdf") ||
    fileName.endsWith(".doc") ||
    fileName.endsWith(".docx");

  if (!ALLOWED_RESUME_TYPES.includes(file.type) && !hasValidExtension) {
    return "Only PDF, DOC, or DOCX files are accepted.";
  }

  if (file.size > MAX_RESUME_BYTES) {
    return "CV file size must be 5 MB or smaller.";
  }

  return null;
}

export function validateJoinApplication({
  roleId,
  coverLetter,
  resumeFile,
  portfolioUrl,
}) {
  const errors = {};

  if (!roleId) {
    errors.roleId = "Please select an available project role.";
  }

  const trimmedLetter = String(coverLetter || "").trim();
  if (trimmedLetter.length < 20) {
    errors.coverLetter = "Cover letter must be at least 20 characters.";
  } else if (trimmedLetter.length > 2500) {
    errors.coverLetter = "Cover letter cannot exceed 2500 characters.";
  }

  const fileErr = validateResumeFile(resumeFile);
  if (fileErr) {
    errors.resumeFile = fileErr;
  }

  const portfolioCheck = validateOptionalHttpUrl(portfolioUrl, "Portfolio URL");
  if (!portfolioCheck.valid) {
    errors.portfolioUrl = portfolioCheck.error;
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      roleId,
      coverLetter: trimmedLetter,
      portfolioUrl: portfolioCheck.value ?? null,
    },
  };
}
