"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { validatePassword } from "@/lib/validations/auth";
import { useToast } from "@/components/ui/Toast";
import Logo from "@/components/shared/Logo";
import Card from "@/components/ui/Card";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";

export default function ResetPasswordPage() {
  const router = useRouter();
  const toast = useToast();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");

    const nextErrors = {};
    const passwordErr = validatePassword(password);
    if (passwordErr) nextErrors.password = passwordErr;
    if (password !== confirmPassword) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setLoading(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });

      if (error) {
        setServerError(error.message || "Unable to update password. Request a new link.");
        return;
      }

      toast.success("Password updated", "You can now continue with your new password.");
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setServerError(err.message || "Unexpected error updating password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="rounded-2xl border-[#E8E9EF] p-8 shadow-sm">
      <div className="mb-6 flex flex-col items-center text-center">
        <Logo height={34} priority />
        <h1 className="mt-5 text-2xl font-bold text-[#191B23]">Choose a new password</h1>
        <p className="mt-1 text-sm text-[#717784]">
          Set a strong password of at least 8 characters.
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
          label="New password"
          type="password"
          name="password"
          autoComplete="new-password"
          placeholder="Minimum 8 characters"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          required
        />

        <Input
          label="Confirm new password"
          type="password"
          name="confirmPassword"
          autoComplete="new-password"
          placeholder="Re-enter your new password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          error={errors.confirmPassword}
          required
        />

        <Button type="submit" loading={loading} className="w-full">
          Update Password
        </Button>
      </form>
    </Card>
  );
}
