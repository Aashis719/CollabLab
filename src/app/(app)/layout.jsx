import { Suspense } from "react";
import { redirect, unstable_rethrow } from "next/navigation";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { listUserConversations } from "@/lib/services/messaging";
import AppShell from "@/components/layout/AppShell";
import Skeleton from "@/components/ui/Skeleton";

async function AuthenticatedGuard({ children }) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  let profile = null;
  let unreadNotifications = 0;
  let unreadMessages = 0;

  try {
    const supabase = await createClient();
    const [profileRes, notifCountRes, conversations] = await Promise.all([
      supabase
        .from("profiles")
        .select("username, full_name, avatar_url, headline")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("is_read", false)
        .neq("type", "new_message"),
      listUserConversations(supabase, user.id),
    ]);

    profile = profileRes.data || null;
    unreadNotifications = notifCountRes.count || 0;
    unreadMessages = (conversations || []).reduce(
      (sum, c) => sum + (c.unreadCount || 0),
      0
    );
  } catch (err) {
    unstable_rethrow(err);
    profile = null;
    unreadNotifications = 0;
    unreadMessages = 0;
  }

  return (
    <AppShell
      user={user}
      profile={profile}
      unreadNotifications={unreadNotifications}
      unreadMessages={unreadMessages}
    >
      {children}
    </AppShell>
  );
}

function AppShellSkeleton() {
  return (
    <div className="flex min-h-screen bg-[#F8F9FC]">
      <div className="hidden lg:block w-64 border-r border-[#E8E9EF] bg-white p-5">
        <Skeleton className="h-9 w-36 mb-8" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>
      <div className="flex-1">
        <div className="h-16 border-b border-[#E8E9EF] bg-white px-6 flex items-center justify-between">
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-9 w-32" />
        </div>
        <div className="p-8">
          <Skeleton className="h-10 w-64 mb-6" />
          <div className="grid gap-6 md:grid-cols-3">
            <Skeleton className="h-36 w-full" />
            <Skeleton className="h-36 w-full" />
            <Skeleton className="h-36 w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AppLayout({ children }) {
  return (
    <Suspense fallback={<AppShellSkeleton />}>
      <AuthenticatedGuard>{children}</AuthenticatedGuard>
    </Suspense>
  );
}
