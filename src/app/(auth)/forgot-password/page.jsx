"use client";

import { useState } from "react";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { validateEmail } from "@/lib/validations/auth";
import { useToast } from "@/components/ui/Toast";
import Logo from "@/components/shared/Logo";
import Card from "@/components/ui/Card";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";

export default function ForgotPasswordPage() {
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");

    const errMsg = validateEmail(email);
    if (errMsg) {
      setEmailError(errMsg);
      return;
    }

    setEmailError("");
    setLoading(true);

    try {
      const supabase = createClient();
      const siteUrl =
        process.env.NEXT_PUBLIC_SITE_URL ||
        (typeof window !== "undefined" ? window.location.origin : "");

      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${siteUrl}/auth/callback?next=/reset-password`,
      });

      if (error) {
        setServerError(error.message || "Unable to send password reset email.");
        return;
      }

      setSent(true);
      toast.success("Reset link sent", "Check your inbox for recovery instructions.");
    } catch (err) {
      setServerError(err.message || "Failed to send reset link.");
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <Card className="text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#E9E5FF] text-[#7F5AF0]">
          <MailCheck className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-[#191B23]">Check your inbox</h1>
        <p className="mt-2 text-sm text-[#717784]">
          If an account exists for <strong className="text-[#191B23]">{email}</strong>, a
          password reset link has been sent.
        </p>
        <div className="mt-6">
          <Link
            href="/login"
            className="inline-flex h-10 w-full items-center justify-center rounded-lg border border-[#E8E9EF] bg-white px-4 text-sm font-medium text-[#191B23] hover:bg-[#F8F9FC]"
          >
            Return to Sign In
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <Card className="rounded-2xl border-[#E8E9EF] p-8 shadow-sm">
      <div className="mb-6 flex flex-col items-center text-center">
        <Logo height={34} priority />
        <h1 className="mt-5 text-2xl font-bold text-[#191B23]">Reset your password</h1>
        <p className="mt-1 text-sm text-[#717784]">
          Enter your account email and we will send you a password recovery link.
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
        <Input
          label="Email address"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={emailError}
          required
        />

        <Button type="submit" loading={loading} className="w-full">
          Send Reset Link
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-[#717784]">
        Remembered your password?{" "}
        <Link href="/login" className="font-semibold text-[#7F5AF0] hover:text-[#6B46E5]">
          Back to Sign In
        </Link>
      </p>
    </Card>
  );
}
