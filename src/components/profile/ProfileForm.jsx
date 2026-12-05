"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink, Save } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  validateProfileInput,
  VISIBILITY_OPTIONS,
} from "@/lib/validations/profile";
import { useToast } from "@/components/ui/Toast";
import Card from "@/components/ui/Card";
import Input from "@/components/ui/Input";
import Textarea from "@/components/ui/Textarea";
import Select from "@/components/ui/Select";
import Button from "@/components/ui/Button";
import AvatarUploader from "@/components/profile/AvatarUploader";

export default function ProfileForm({ userId, userEmail, initialProfile, fallbackName, fallbackUsername }) {
  const router = useRouter();
  const toast = useToast();

  const [form, setForm] = useState({
    full_name: initialProfile?.full_name || fallbackName || "",
    username: initialProfile?.username || fallbackUsername || "",
    headline: initialProfile?.headline || "",
    bio: initialProfile?.bio || "",
    location: initialProfile?.location || "",
    github_url: initialProfile?.github_url || "",
    portfolio_url: initialProfile?.portfolio_url || "",
    website_url: initialProfile?.website_url || "",
    visibility: initialProfile?.visibility || "public",
  });

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedUsername, setSavedUsername] = useState(initialProfile?.username || "");

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");

    const validation = validateProfileInput(form);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSaving(true);

    try {
      const supabase = createClient();

      const payload = {
        id: userId,
        ...validation.sanitized,
      };

      const { error } = await supabase
        .from("profiles")
        .upsert(payload, { onConflict: "id" });

      if (error) {
        if (error.code === "23505") {
          setErrors({ username: "This username is already taken. Try another one." });
          return;
        }
        throw error;
      }

      setSavedUsername(validation.sanitized.username);
      setForm((prev) => ({
        ...prev,
        username: validation.sanitized.username,
      }));

      toast.success("Profile saved", "Your profile details have been updated.");
      router.refresh();
    } catch (err) {
      setServerError(err.message || "Could not save profile changes.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <div className="flex flex-col gap-2 border-b border-[#E8E9EF] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-[#191B23]">Profile Details</h2>
          <p className="text-xs text-[#717784]">
            Account email: <span className="font-medium text-[#191B23]">{userEmail}</span>
          </p>
        </div>

        {savedUsername && (
          <Link
            href={`/profile/${savedUsername}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8E9EF] bg-[#F8F9FC] px-3 py-1.5 text-xs font-medium text-[#191B23] hover:border-[#7F5AF0]/40"
          >
            <span>View Public Profile</span>
            <ExternalLink className="h-3.5 w-3.5 text-[#7F5AF0]" aria-hidden="true" />
          </Link>
        )}
      </div>

      <div className="border-b border-[#E8E9EF] py-5">
        <AvatarUploader
          userId={userId}
          fullName={form.full_name}
          initialAvatarUrl={initialProfile?.avatar_url}
        />
      </div>

      {serverError && (
        <div
          role="alert"
          className="mt-5 rounded-lg border border-[#DC2626]/30 bg-[#FEE2E2] px-3.5 py-2.5 text-sm text-[#B91C1C]"
        >
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-5" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Full name"
            name="full_name"
            placeholder="Aarav Sharma"
            value={form.full_name}
            onChange={(e) => updateField("full_name", e.target.value)}
            error={errors.full_name}
            required
          />

          <Input
            label="Username"
            name="username"
            placeholder="aarav_dev"
            hint="Public URL: /profile/username"
            value={form.username}
            onChange={(e) =>
              updateField("username", e.target.value.trim().toLowerCase())
            }
            error={errors.username}
            required
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Professional headline"
            name="headline"
            placeholder="Full-Stack Developer & UI Designer"
            value={form.headline}
            onChange={(e) => updateField("headline", e.target.value)}
            error={errors.headline}
          />

          <Input
            label="Location"
            name="location"
            placeholder="Kathmandu, Nepal"
            value={form.location}
            onChange={(e) => updateField("location", e.target.value)}
            error={errors.location}
          />
        </div>

        <Textarea
          label="Bio"
          name="bio"
          rows={4}
          placeholder="Tell collaborators about your background, interests, and the types of projects you enjoy building."
          value={form.bio}
          onChange={(e) => updateField("bio", e.target.value)}
          error={errors.bio}
          hint={`${form.bio.length}/1000 characters`}
        />

        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label="GitHub profile URL"
            type="url"
            name="github_url"
            placeholder="https://github.com/username"
            value={form.github_url}
            onChange={(e) => updateField("github_url", e.target.value)}
            error={errors.github_url}
          />

          <Input
            label="Portfolio URL"
            type="url"
            name="portfolio_url"
            placeholder="https://yourportfolio.com"
            value={form.portfolio_url}
            onChange={(e) => updateField("portfolio_url", e.target.value)}
            error={errors.portfolio_url}
          />

          <Input
            label="Personal website URL"
            type="url"
            name="website_url"
            placeholder="https://yoursite.com"
            value={form.website_url}
            onChange={(e) => updateField("website_url", e.target.value)}
            error={errors.website_url}
          />
        </div>

        <Select
          label="Profile visibility"
          name="visibility"
          value={form.visibility}
          onChange={(e) => updateField("visibility", e.target.value)}
          options={VISIBILITY_OPTIONS}
          hint="Private profiles hide your profile details, declared skills, and verified experience from other users."
        />

        <div className="flex justify-end border-t border-[#E8E9EF] pt-4">
          <Button type="submit" loading={saving}>
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>Save Profile</span>
          </Button>
        </div>
      </form>
    </Card>
  );
}
