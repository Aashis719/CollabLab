const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeUsername(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}

export function validateEmail(email) {
  const cleaned = String(email || "").trim();
  if (!cleaned) return "Email address is required.";
  if (!EMAIL_REGEX.test(cleaned)) return "Enter a valid email address.";
  return null;
}

export function validatePassword(password) {
  const value = String(password || "");
  if (!value) return "Password is required.";
  if (value.length < 8) return "Password must be at least 8 characters.";
  return null;
}

export function validateRegistration({ fullName, username, email, password, confirmPassword }) {
  const errors = {};

  const trimmedName = String(fullName || "").trim();
  if (trimmedName.length < 2) {
    errors.fullName = "Full name must be at least 2 characters.";
  }

  const normalizedUsername = normalizeUsername(username);
  if (!USERNAME_REGEX.test(normalizedUsername)) {
    errors.username =
      "Username must be 3–24 characters using lowercase letters, numbers, or underscores.";
  }

  const emailError = validateEmail(email);
  if (emailError) errors.email = emailError;

  const passwordError = validatePassword(password);
  if (passwordError) errors.password = passwordError;

  if (password !== confirmPassword) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    normalizedUsername,
    trimmedName,
  };
}
