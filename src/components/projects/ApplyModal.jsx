"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileUp, Send } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  sanitizeFileName,
  validateJoinApplication,
} from "@/lib/validations/recruitment";
import { useToast } from "@/components/ui/Toast";
import Modal from "@/components/ui/Modal";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";

export default function ApplyModal({
  open,
  onClose,
  project,
  openRoles = [],
  initialRoleId = "",
  userId,
}) {
  const router = useRouter();
  const toast = useToast();

  const [roleId, setRoleId] = useState(initialRoleId || openRoles[0]?.id || "");
  const [coverLetter, setCoverLetter] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [resumeFile, setResumeFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");

    const validation = validateJoinApplication({
      roleId,
      coverLetter,
      resumeFile,
      portfolioUrl,
    });

    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const supabase = createClient();
      const safeName = sanitizeFileName(resumeFile.name);
      const storagePath = `${project.id}/${userId}/${Date.now()}-${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from("join-documents")
        .upload(storagePath, resumeFile, {
          cacheControl: "3600",
          upsert: false,
          contentType: resumeFile.type || "application/pdf",
        });

      if (uploadError) {
        throw uploadError;
      }

      const { error: rpcError } = await supabase.rpc("submit_join_request", {
        p_project_id: project.id,
        p_role_id: validation.sanitized.roleId,
        p_cover_letter: validation.sanitized.coverLetter,
        p_resume_path: storagePath,
        p_portfolio_url: validation.sanitized.portfolioUrl,
      });

      if (rpcError) {
        throw rpcError;
      }

      toast.success(
        "Application submitted",
        "The project owner has been notified of your request."
      );
      setCoverLetter("");
      setPortfolioUrl("");
      setResumeFile(null);
      onClose?.();
      router.refresh();
    } catch (err) {
      setServerError(err.message || "Could not submit your application.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Apply to ${project.title}`}
      description="Select an open role, write a short cover letter, and attach your CV."
      maxWidth="max-w-xl"
    >
      {serverError && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-[#DC2626]/30 bg-[#FEE2E2] px-3.5 py-2.5 text-sm text-[#B91C1C]"
        >
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <Select
          label="Project role"
          value={roleId}
          onChange={(e) => setRoleId(e.target.value)}
          error={errors.roleId}
          required
        >
          {openRoles.map((role) => (
            <option key={role.id} value={role.id}>
              {role.title} ({role.available} {role.available === 1 ? "spot" : "spots"} open)
            </option>
          ))}
        </Select>

        <Textarea
          label="Cover letter"
          rows={4}
          placeholder="Explain why you're a great fit for this role and any relevant experience..."
          value={coverLetter}
          onChange={(e) => setCoverLetter(e.target.value)}
          error={errors.coverLetter}
          hint={`${coverLetter.length}/2500 characters`}
          required
        />

        <div>
          <label
            htmlFor="apply-resume"
            className="mb-1.5 block text-sm font-medium text-[#191B23]"
          >
            CV / Resume <span className="text-[#DC2626]">*</span>
          </label>
          <label
            htmlFor="apply-resume"
            className={`flex cursor-pointer items-center justify-between rounded-lg border border-dashed px-4 py-3 text-sm transition-colors ${
              errors.resumeFile
                ? "border-[#DC2626] bg-[#FEE2E2]/30"
                : "border-[#E8E9EF] bg-[#F8F9FC] hover:border-[#7F5AF0]"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <FileUp className="h-4 w-4 shrink-0 text-[#7F5AF0]" aria-hidden="true" />
              <span className="truncate text-[#191B23]">
                {resumeFile ? resumeFile.name : "Upload PDF, DOC, or DOCX (max 5 MB)"}
              </span>
            </div>
            <span className="shrink-0 text-xs font-semibold text-[#7F5AF0]">
              Browse
            </span>
            <input
              id="apply-resume"
              type="file"
              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(e) => {
                setResumeFile(e.target.files?.[0] || null);
                if (errors.resumeFile) {
                  setErrors((prev) => ({ ...prev, resumeFile: undefined }));
                }
              }}
              className="hidden"
            />
          </label>
          {errors.resumeFile && (
            <p className="mt-1 text-xs text-[#DC2626]" role="alert">
              {errors.resumeFile}
            </p>
          )}
        </div>

        <Input
          label="Portfolio URL (optional, recommended)"
          type="url"
          placeholder="https://yourportfolio.com"
          value={portfolioUrl}
          onChange={(e) => setPortfolioUrl(e.target.value)}
          error={errors.portfolioUrl}
        />

        <div className="mt-2 flex items-center justify-end gap-2 border-t border-[#E8E9EF] pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>Submit Application</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}
