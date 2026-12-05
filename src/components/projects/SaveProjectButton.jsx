"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bookmark } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/utils/cn";

export default function SaveProjectButton({
  projectId,
  userId,
  initialSaved = false,
  showLabel = false,
  className = "",
}) {
  const router = useRouter();
  const toast = useToast();
  const [saved, setSaved] = useState(initialSaved);
  const [busy, setBusy] = useState(false);

  if (!userId) return null;

  async function handleToggle() {
    if (busy) return;
    setBusy(true);
    const nextState = !saved;
    setSaved(nextState);

    try {
      const supabase = createClient();
      if (nextState) {
        const { error } = await supabase.from("saved_projects").insert({
          user_id: userId,
          project_id: projectId,
        });
        if (error && error.code !== "23505") throw error;
        toast.success("Project saved", "Added to your Saved projects.");
      } else {
        const { error } = await supabase
          .from("saved_projects")
          .delete()
          .eq("user_id", userId)
          .eq("project_id", projectId);
        if (error) throw error;
        toast.info("Removed", "Removed from your Saved projects.");
      }
      router.refresh();
    } catch (err) {
      setSaved(!nextState);
      toast.error("Action failed", err.message || "Could not update saved state.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={busy}
      aria-label={saved ? "Unsave project" : "Save project"}
      aria-pressed={saved}
      className={cn(
        "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border transition-colors cursor-pointer disabled:opacity-60",
        showLabel ? "px-3.5 text-xs font-semibold" : "w-9",
        saved
          ? "border-[#7F5AF0]/40 bg-[#E9E5FF] text-[#6B46E5]"
          : "border-[#E8E9EF] bg-white text-[#717784] hover:border-[#7F5AF0]/40 hover:text-[#191B23]",
        className
      )}
    >
      <Bookmark className={cn("h-4 w-4", saved && "fill-current")} aria-hidden="true" />
      {showLabel && <span>{saved ? "Saved" : "Save Project"}</span>}
    </button>
  );
}
