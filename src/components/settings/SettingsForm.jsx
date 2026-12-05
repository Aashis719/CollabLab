"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, Save } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { VISIBILITY_OPTIONS } from "@/lib/validations/profile";
import { useToast } from "@/components/ui/Toast";
import Card from "@/components/ui/Card";
import Select from "@/components/ui/Select";
import Button from "@/components/ui/Button";
import Avatar from "@/components/ui/Avatar";

const MESSAGE_PRIVACY_OPTIONS = [
  { value: "everyone", label: "Everyone — any registered user can message you" },
  { value: "connections", label: "Connections Only — only accepted connections" },
  { value: "nobody", label: "Nobody — disable new direct messages" },
];

export default function SettingsForm({
  userId,
  initialVisibility = "public",
  initialPrefs = null,
  initialBlockedUsers = [],
}) {
  const router = useRouter();
  const toast = useToast();

  const [visibility, setVisibility] = useState(initialVisibility || "public");
  const [messagePrivacy, setMessagePrivacy] = useState(
    initialPrefs?.message_privacy || "everyone"
  );
  const [emailNotifications, setEmailNotifications] = useState(
    initialPrefs?.email_notifications ?? true
  );
  const [projectNotifications, setProjectNotifications] = useState(
    initialPrefs?.project_notifications ?? true
  );
  const [messageNotifications, setMessageNotifications] = useState(
    initialPrefs?.message_notifications ?? true
  );
  const [connectionNotifications, setConnectionNotifications] = useState(
    initialPrefs?.connection_notifications ?? true
  );
  const [blockedUsers, setBlockedUsers] = useState(initialBlockedUsers);
  const [unblockingId, setUnblockingId] = useState(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const supabase = createClient();

      const [profileRes, prefsRes] = await Promise.all([
        supabase.from("profiles").update({ visibility }).eq("id", userId),
        supabase.from("user_preferences").upsert(
          {
            user_id: userId,
            message_privacy: messagePrivacy,
            email_notifications: emailNotifications,
            project_notifications: projectNotifications,
            message_notifications: messageNotifications,
            connection_notifications: connectionNotifications,
          },
          { onConflict: "user_id" }
        ),
      ]);

      if (profileRes.error) throw profileRes.error;
      if (prefsRes.error) throw prefsRes.error;

      toast.success(
        "Settings saved",
        "Your privacy and notification preferences are active."
      );
      router.refresh();
    } catch (err) {
      toast.error("Save failed", err.message || "Could not update settings.");
    } finally {
      setSaving(false);
    }
  }

  async function handleUnblock(targetId) {
    setUnblockingId(targetId);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("unblock_user", {
        p_target_user_id: targetId,
      });
      if (error) throw error;
      setBlockedUsers((prev) => prev.filter((u) => u.blocked_id !== targetId));
      toast.info("User unblocked");
      router.refresh();
    } catch (err) {
      toast.error("Failed to unblock", err.message || "Please try again.");
    } finally {
      setUnblockingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <Card>
          <div className="flex items-center justify-between border-b border-[#E8E9EF] pb-4">
            <div>
              <h2 className="text-base font-semibold text-[#191B23]">
                Privacy Controls
              </h2>
              <p className="text-xs text-[#717784]">
                Enforced on the backend and database policies.
              </p>
            </div>
            <Link
              href="/profile/edit"
              className="text-xs font-semibold text-[#7F5AF0] hover:underline"
            >
              Edit Profile Info
            </Link>
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <Select
              label="Profile visibility"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value)}
              options={VISIBILITY_OPTIONS}
            />
            <Select
              label="Who can send you direct messages"
              value={messagePrivacy}
              onChange={(e) => setMessagePrivacy(e.target.value)}
              options={MESSAGE_PRIVACY_OPTIONS}
            />
          </div>
        </Card>

        <Card>
          <div className="border-b border-[#E8E9EF] pb-4">
            <h2 className="text-base font-semibold text-[#191B23]">
              Notification Preferences
            </h2>
            <p className="text-xs text-[#717784]">
              Choose which platform events generate notifications.
            </p>
          </div>

          <div className="mt-4 flex flex-col gap-3">
            {[
              {
                label: "Project updates (applications, approvals, task reviews)",
                checked: projectNotifications,
                onChange: setProjectNotifications,
              },
              {
                label: "Connection requests & acceptances",
                checked: connectionNotifications,
                onChange: setConnectionNotifications,
              },
              {
                label: "Direct messages & project @mentions",
                checked: messageNotifications,
                onChange: setMessageNotifications,
              },
              {
                label: "Email summaries",
                checked: emailNotifications,
                onChange: setEmailNotifications,
              },
            ].map((item) => (
              <label
                key={item.label}
                className="flex items-center justify-between rounded-xl border border-[#E8E9EF] bg-[#F8F9FC] px-4 py-3 text-sm text-[#191B23] cursor-pointer"
              >
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.onChange(e.target.checked)}
                  className="h-4 w-4 rounded border-[#E8E9EF] accent-[#7F5AF0]"
                />
              </label>
            ))}
          </div>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" loading={saving}>
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>Save Preferences</span>
          </Button>
        </div>
      </form>

      {/* Blocked Users */}
      <Card>
        <div className="flex items-center gap-2 border-b border-[#E8E9EF] pb-4">
          <Ban className="h-4 w-4 text-[#DC2626]" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-[#191B23]">Blocked Users</h2>
            <p className="text-xs text-[#717784]">
              Blocked users cannot send you direct messages or connection requests.
            </p>
          </div>
        </div>

        {blockedUsers.length === 0 ? (
          <p className="mt-4 text-xs text-[#717784]">You have not blocked any users.</p>
        ) : (
          <div className="mt-4 divide-y divide-[#E8E9EF] rounded-xl border border-[#E8E9EF]">
            {blockedUsers.map((row) => {
              const name = row.blocked?.full_name || "User";
              return (
                <div
                  key={row.blocked_id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={row.blocked?.avatar_url} name={name} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#191B23]">{name}</p>
                      {row.blocked?.username && (
                        <p className="truncate font-mono text-xs text-[#717784]">
                          @{row.blocked.username}
                        </p>
                      )}
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    loading={unblockingId === row.blocked_id}
                    onClick={() => handleUnblock(row.blocked_id)}
                  >
                    Unblock
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
