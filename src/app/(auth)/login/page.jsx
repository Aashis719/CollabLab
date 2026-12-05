"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { validateEmail } from "@/lib/validations/auth";
import { useToast } from "@/components/ui/Toast";
import Logo from "@/components/shared/Logo";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";

function getSafeNext(nextParam) {
  if (!nextParam || !nextParam.startsWith("/") || nextParam.startsWith("//")) {
    return "/dashboard";
  }
  return nextParam;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();

  const nextPath = getSafeNext(searchParams.get("next"));
  const callbackError = searchParams.get("error") === "auth_callback_failed";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(
    callbackError
      ? "Your verification or reset link is invalid or expired. Please try again."
      : ""
  );

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");

    const nextErrors = {};
    const emailErr = validateEmail(email);
    if (emailErr) nextErrors.email = emailErr;
    if (!password) nextErrors.password = "Password is required.";

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setLoading(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setServerError(error.message || "Invalid email or password.");
        return;
      }

      toast.success("Welcome back", "You are now signed in.");
      router.push(nextPath);
      router.refresh();
    } catch (err) {
      setServerError(
        err.message || "Unable to sign in. Check your connection and configuration."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="rounded-2xl border-[#E8E9EF] p-8 shadow-sm">
      <div className="mb-6 flex flex-col items-center text-center">
        <Logo height={34} priority />
        <h1 className="mt-5 text-2xl font-bold text-[#191B23]">Welcome back</h1>
        <p className="mt-1 text-sm text-[#717784]">
          Sign in to continue collaborating.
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

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <div>
          <label
            htmlFor="login-email"
            className="mb-1.5 block text-sm font-medium text-[#191B23]"
          >
            Email address
          </label>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#717784]"
              aria-hidden="true"
            />
            <input
              id="login-email"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(errors.email)}
              className={`h-10 w-full rounded-lg border bg-white pl-9 pr-3 text-sm text-[#191B23] placeholder:text-[#717784]/70 transition-colors ${
                errors.email
                  ? "border-[#DC2626]"
                  : "border-[#E8E9EF] hover:border-[#717784]/50 focus:border-[#7F5AF0]"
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
            htmlFor="login-password"
            className="mb-1.5 block text-sm font-medium text-[#191B23]"
          >
            Password
          </label>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#717784]"
              aria-hidden="true"
            />
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              name="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(errors.password)}
              className={`h-10 w-full rounded-lg border bg-white pl-9 pr-10 text-sm text-[#191B23] placeholder:text-[#717784]/70 transition-colors ${
                errors.password
                  ? "border-[#DC2626]"
                  : "border-[#E8E9EF] hover:border-[#717784]/50 focus:border-[#7F5AF0]"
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

        <div className="flex items-center justify-between text-xs">
          <label className="inline-flex items-center gap-2 text-[#717784] cursor-pointer">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-[#E8E9EF] accent-[#7F5AF0]"
            />
            <span>Remember me</span>
          </label>
          <Link
            href="/forgot-password"
            className="font-medium text-[#7F5AF0] hover:text-[#6B46E5]"
          >
            Forgot password?
          </Link>
        </div>

        <Button type="submit" loading={loading} className="mt-1 h-11 w-full">
          <span>Sign In</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3 text-xs text-[#717784]">
        <span className="h-px flex-1 bg-[#E8E9EF]" />
        <span>or</span>
        <span className="h-px flex-1 bg-[#E8E9EF]" />
      </div>

      <p className="text-center text-sm text-[#717784]">
        Don&apos;t have an account?{" "}
        <Link href="/register" className="font-semibold text-[#7F5AF0] hover:text-[#6B46E5]">
          Create an account
        </Link>
      </p>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <Card className="rounded-2xl p-8">
          <div className="h-80 animate-pulse rounded-lg bg-[#F8F9FC]" />
        </Card>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
