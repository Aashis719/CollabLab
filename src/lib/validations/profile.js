const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/;

export const PROFICIENCY_OPTIONS = [
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
  { value: "expert", label: "Expert" },
];

export const VISIBILITY_OPTIONS = [
  { value: "public", label: "Public — visible to everyone" },
  { value: "private", label: "Private — visible only to you" },
];

export const ALLOWED_AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

export function validateOptionalHttpUrl(rawValue, label = "URL") {
  const value = String(rawValue || "").trim();
  if (!value) return { valid: true, value: null };

  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return {
        valid: false,
        error: `${label} must start with http:// or https://.`,
      };
    }
    return { valid: true, value: parsed.toString() };
  } catch {
    return { valid: false, error: `Enter a valid ${label.toLowerCase()}.` };
  }
}

export function validateProfileInput(input) {
  const errors = {};

  const username = String(input.username || "").trim().toLowerCase();
  if (!USERNAME_REGEX.test(username)) {
    errors.username =
      "Username must be 3–24 characters using lowercase letters, numbers, or underscores.";
  }

  const fullName = String(input.full_name || "").trim();
  if (fullName.length < 2 || fullName.length > 80) {
    errors.full_name = "Full name must be between 2 and 80 characters.";
  }

  const headline = String(input.headline || "").trim();
  if (headline.length > 120) {
    errors.headline = "Headline cannot exceed 120 characters.";
  }

  const bio = String(input.bio || "").trim();
  if (bio.length > 1000) {
    errors.bio = "Bio cannot exceed 1000 characters.";
  }

  const location = String(input.location || "").trim();
  if (location.length > 80) {
    errors.location = "Location cannot exceed 80 characters.";
  }

  const githubCheck = validateOptionalHttpUrl(input.github_url, "GitHub URL");
  if (!githubCheck.valid) errors.github_url = githubCheck.error;

  const portfolioCheck = validateOptionalHttpUrl(input.portfolio_url, "Portfolio URL");
  if (!portfolioCheck.valid) errors.portfolio_url = portfolioCheck.error;

  const websiteCheck = validateOptionalHttpUrl(input.website_url, "Website URL");
  if (!websiteCheck.valid) errors.website_url = websiteCheck.error;

  const visibility = input.visibility === "private" ? "private" : "public";

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      username,
      full_name: fullName,
      headline: headline || null,
      bio: bio || null,
      location: location || null,
      github_url: githubCheck.value ?? null,
      portfolio_url: portfolioCheck.value ?? null,
      website_url: websiteCheck.value ?? null,
      visibility,
    },
  };
}

export function validateAvatarFile(file) {
  if (!file) {
    return "Please choose an image file.";
  }
  if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
    return "Only JPG, PNG, and WebP images are allowed.";
  }
  if (file.size > MAX_AVATAR_BYTES) {
    return "Avatar image must be 2 MB or smaller.";
  }
  return null;
}
