import { redirect } from "next/navigation";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import SettingsForm from "@/components/settings/SettingsForm";

export const metadata = {
  title: "Settings",
};

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/settings");
  }

  const supabase = await createClient();
  const [profileRes, prefsRes, blocksRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("visibility")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("user_preferences")
      .select(
        "message_privacy, email_notifications, project_notifications, message_notifications, connection_notifications"
      )
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("user_blocks")
      .select("blocked_id, created_at, blocked:blocked_id(id, username, full_name, avatar_url)")
      .eq("blocker_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-[#191B23]">Settings &amp; Privacy</h1>
        <p className="mt-1 text-sm text-[#717784]">
          Control your profile visibility, messaging privacy, blocked users, and notifications.
        </p>
      </div>

      <SettingsForm
        userId={user.id}
        initialVisibility={profileRes.data?.visibility || "public"}
        initialPrefs={prefsRes.data || null}
        initialBlockedUsers={blocksRes.data || []}
      />
    </div>
  );
}
