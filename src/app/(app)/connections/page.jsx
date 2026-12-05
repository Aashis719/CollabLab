import Link from "next/link";
import { redirect } from "next/navigation";
import { UserPlus } from "lucide-react";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import ConnectionsManager from "@/components/connections/ConnectionsManager";

export const metadata = {
  title: "Connections",
};

export default async function ConnectionsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/connections");
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("connections")
    .select(
      `
      id,
      requester_id,
      addressee_id,
      status,
      created_at,
      requester:requester_id (
        id,
        username,
        full_name,
        avatar_url,
        headline
      ),
      addressee:addressee_id (
        id,
        username,
        full_name,
        avatar_url,
        headline
      )
    `
    )
    .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`)
    .in("status", ["pending", "accepted"])
    .order("created_at", { ascending: false });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#191B23]">Connections</h1>
          <p className="mt-1 text-sm text-[#717784]">
            Manage your accepted connections, incoming invitations, and sent requests.
          </p>
        </div>

        <Link
          href="/discover/connections"
          className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#7F5AF0] px-4 text-sm font-medium text-white hover:bg-[#6B46E5] self-start"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          <span>Find Connections</span>
        </Link>
      </div>

      <ConnectionsManager currentUserId={user.id} initialRows={data || []} />
    </div>
  );
}
