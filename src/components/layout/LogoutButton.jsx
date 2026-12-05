"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/Toast";
import Button from "@/components/ui/Button";

export default function LogoutButton({ variant = "ghost", size = "sm", className = "" }) {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;

      toast.success("Signed out", "Your session has been closed.");
      router.push("/login");
      router.refresh();
    } catch (err) {
      toast.error("Sign out failed", err.message || "Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      variant={variant}
      size={size}
      loading={loading}
      onClick={handleLogout}
      className={className}
    >
      <LogOut className="h-4 w-4" aria-hidden="true" />
      <span>Sign Out</span>
    </Button>
  );
}
