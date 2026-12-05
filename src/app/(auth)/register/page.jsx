"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  User,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { normalizeUsername, validateRegistration } from "@/lib/validations/auth";
import { useToast } from "@/components/ui/Toast";
import Logo from "@/components/shared/Logo";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";

export default function RegisterPage() {
  const router = useRouter();
  const toast = useToast();

  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreedTerms, setAgreedTerms] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [verificationSent, setVerificationSent] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");

    const validation = validateRegistration({
      fullName,
      username,
      email,
      password,
      confirmPassword,
    });

    if (!agreedTerms) {
      validation.errors.terms = "Please accept the platform guidelines to continue.";
      validation.isValid = false;
    }

    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setLoading(true);

    try {
      const supabase = createClient();
      const siteUrl =
        process.env.NEXT_PUBLIC_SITE_URL ||
        (typeof window !== "undefined" ? window.location.origin : "");

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${siteUrl}/auth/callback?next=/dashboard`,
          data: {
            full_name: validation.trimmedName,
            username: validation.normalizedUsername,
          },
        },
      });

      if (error) {
        setServerError(error.message || "Could not create account.");
        return;
      }

      if (data?.session && data?.user) {
        await supabase.from("profiles").upsert(
          {
            id: data.user.id,
            username: validation.normalizedUsername,
            full_name: validation.trimmedName,
          },
          { onConflict: "id", ignoreDuplicates: true }
        );

        await supabase.from("user_preferences").upsert(
          { user_id: data.user.id },
          { onConflict: "user_id", ignoreDuplicates: true }
        );

        toast.success("Account created", "Welcome to CollabLab.");
        router.push("/dashboard");
        router.refresh();
        return;
      }

      setVerificationSent(true);
      toast.success(
        "Check your email",
        "Confirm your email address to activate your account."
      );
    } catch (err) {
      setServerError(err.message || "Unexpected error during registration.");
    } finally {
      setLoading(false);
    }
  }

  if (verificationSent) {
    return (
      <Card className="rounded-2xl p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#DCFCE7] text-[#16A34A]">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-[#191B23]">Verify your email</h1>
        <p className="mt-2 text-sm text-[#717784]">
          We sent a confirmation link to <strong className="text-[#191B23]">{email}</strong>.
          Open the link to complete registration and access your workspace.
        </p>
        <div className="mt-6">
          <Link
            href="/login"
            className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-[#7F5AF0] px-4 text-sm font-medium text-white hover:bg-[#6B46E5]"
          >
            Go to Sign In
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <Card className="rounded-2xl border-[#E8E9EF] p-8 shadow-sm">
      <div className="mb-6 flex flex-col items-center text-center">
        <Logo height={34} priority />
        <h1 className="mt-5 text-2xl font-bold text-[#191B23]">
          Create your CollabLab account
        </h1>
        <p className="mt-1 text-sm text-[#717784]">
          Join our community of collaborators and innovators.
        </p>
      </div>

      {serverError && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-[#DC2626]/30 bg-[#FEE2E2] px-3.5 py-2.5 text-sm text-[#B91C1C]"
        >
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5" noValidate>
        <div>
          <label
            htmlFor="reg-fullname"
            className="mb-1 block text-sm font-medium text-[#191B23]"
          >
            Full name
          </label>
          <div className="relative">
            <User
              className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#717784]"
              aria-hidden="true"
            />
            <input
              id="reg-fullname"
              type="text"
              name="fullName"
              autoComplete="name"
              placeholder="Enter your full name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={`h-10 w-full rounded-lg border bg-white pl-9 pr-3 text-sm text-[#191B23] placeholder:text-[#717784]/70 ${
                errors.fullName ? "border-[#DC2626]" : "border-[#E8E9EF] focus:border-[#7F5AF0]"
              }`}
              required
            />
          </div>
          {errors.fullName && (
            <p className="mt-1 text-xs text-[#DC2626]" role="alert">
              {errors.fullName}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="reg-username"
            className="mb-1 block text-sm font-medium text-[#191B23]"
          >
            Username
          </label>
          <div className="relative">
            <Users
              className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#717784]"
              aria-hidden="true"
            />
            <input
              id="reg-username"
              type="text"
              name="username"
              autoComplete="username"
              placeholder="Choose a username"
              value={username}
              onChange={(e) => setUsername(normalizeUsername(e.target.value))}
              className={`h-10 w-full rounded-lg border bg-white pl-9 pr-3 text-sm text-[#191B23] placeholder:text-[#717784]/70 ${
                errors.username ? "border-[#DC2626]" : "border-[#E8E9EF] focus:border-[#7F5AF0]"
              }`}
              required
            />
          </div>
          {errors.username && (
            <p className="mt-1 text-xs text-[#DC2626]" role="alert">
              {errors.username}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="reg-email"
            className="mb-1 block text-sm font-medium text-[#191B23]"
          >
            Email address
          </label>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#717784]"
              aria-hidden="true"
            />
            <input
              id="reg-email"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`h-10 w-full rounded-lg border bg-white pl-9 pr-3 text-sm text-[#191B23] placeholder:text-[#717784]/70 ${
                errors.email ? "border-[#DC2626]" : "border-[#E8E9EF] focus:border-[#7F5AF0]"
              }`}
              required
            />
          </div>
          {errors.email && (
            <p className="mt-1 text-xs text-[#DC2626]" role="alert">
              {errors.email}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="reg-password"
            className="mb-1 block text-sm font-medium text-[#191B23]"
          >
            Password
          </label>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#717784]"
              aria-hidden="true"
            />
            <input
              id="reg-password"
              type={showPassword ? "text" : "password"}
              name="password"
              autoComplete="new-password"
              placeholder="Create a password (min 8 chars)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`h-10 w-full rounded-lg border bg-white pl-9 pr-10 text-sm text-[#191B23] placeholder:text-[#717784]/70 ${
                errors.password ? "border-[#DC2626]" : "border-[#E8E9EF] focus:border-[#7F5AF0]"
              }`}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-2.5 rounded p-0.5 text-[#717784] hover:text-[#191B23] cursor-pointer"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && (
            <p className="mt-1 text-xs text-[#DC2626]" role="alert">
              {errors.password}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="reg-confirm"
            className="mb-1 block text-sm font-medium text-[#191B23]"
          >
            Confirm password
          </label>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#717784]"
              aria-hidden="true"
            />
            <input
              id="reg-confirm"
              type={showPassword ? "text" : "password"}
              name="confirmPassword"
              autoComplete="new-password"
              placeholder="Confirm your password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={`h-10 w-full rounded-lg border bg-white pl-9 pr-3 text-sm text-[#191B23] placeholder:text-[#717784]/70 ${
                errors.confirmPassword
                  ? "border-[#DC2626]"
                  : "border-[#E8E9EF] focus:border-[#7F5AF0]"
              }`}
              required
            />
          </div>
          {errors.confirmPassword && (
            <p className="mt-1 text-xs text-[#DC2626]" role="alert">
              {errors.confirmPassword}
            </p>
          )}
        </div>

        <label className="mt-1 flex items-start gap-2 text-xs text-[#717784] cursor-pointer">
          <input
            type="checkbox"
            checked={agreedTerms}
            onChange={(e) => setAgreedTerms(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-[#E8E9EF] accent-[#7F5AF0]"
          />
          <span>
            I agree to follow CollabLab&apos;s collaboration guidelines and privacy terms.
          </span>
        </label>
        {errors.terms && (
          <p className="text-xs text-[#DC2626]" role="alert">
            {errors.terms}
          </p>
        )}

        <Button type="submit" loading={loading} className="mt-1 h-11 w-full">
          <span>Create Account</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3 text-xs text-[#717784]">
        <span className="h-px flex-1 bg-[#E8E9EF]" />
        <span>or</span>
        <span className="h-px flex-1 bg-[#E8E9EF]" />
      </div>

      <p className="text-center text-sm text-[#717784]">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-[#7F5AF0] hover:text-[#6B46E5]">
          Sign in
        </Link>
      </p>
    </Card>
  );
}
