import Link from "next/link";
import { redirect } from "next/navigation";
import { Settings } from "lucide-react";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import NotificationList from "@/components/notifications/NotificationList";

export const metadata = {
  title: "Notifications",
};

export default async function NotificationsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/notifications");
  }

  const supabase = await createClient();
  const { data: rawItems } = await supabase
    .from("notifications")
    .select(
      `
      id,
      type,
      title,
      body,
      entity_type,
      entity_id,
      action_url,
      is_read,
      created_at,
      actor:actor_id (
        id,
        username,
        full_name,
        avatar_url
      )
    `
    )
    .eq("user_id", user.id)
    .neq("type", "new_message")
    .order("created_at", { ascending: false })
    .limit(50);

  const items = rawItems || [];

  // Batch-resolve project context and exact workspace destinations by entity_type
  const taskIds = items
    .filter((n) => n.entity_type === "task" && n.entity_id)
    .map((n) => n.entity_id);
  const joinRequestIds = items
    .filter((n) => n.entity_type === "join_request" && n.entity_id)
    .map((n) => n.entity_id);
  const projectIds = items
    .filter((n) => n.entity_type === "project" && n.entity_id)
    .map((n) => n.entity_id);
  const convIds = items
    .filter((n) => n.entity_type === "conversation" && n.entity_id)
    .map((n) => n.entity_id);

  const [tasksRes, jrRes, projectsRes, convsRes] = await Promise.all([
    taskIds.length > 0
      ? supabase
          .from("tasks")
          .select("id, title, projects:project_id ( id, slug, title )")
          .in("id", taskIds)
      : Promise.resolve({ data: [] }),
    joinRequestIds.length > 0
      ? supabase
          .from("project_join_requests")
          .select("id, projects:project_id ( id, slug, title )")
          .in("id", joinRequestIds)
      : Promise.resolve({ data: [] }),
    projectIds.length > 0
      ? supabase.from("projects").select("id, slug, title").in("id", projectIds)
      : Promise.resolve({ data: [] }),
    convIds.length > 0
      ? supabase
          .from("conversations")
          .select("id, type, projects:project_id ( id, slug, title )")
          .in("id", convIds)
      : Promise.resolve({ data: [] }),
  ]);

  const taskMap = new Map((tasksRes.data || []).map((t) => [t.id, t]));
  const jrMap = new Map((jrRes.data || []).map((j) => [j.id, j]));
  const projectMap = new Map((projectsRes.data || []).map((p) => [p.id, p]));
  const convMap = new Map((convsRes.data || []).map((c) => [c.id, c]));

  const enrichedItems = items.map((item) => {
    let resolvedHref = item.action_url || null;
    let projectTitle = null;

    if (item.entity_type === "connection") {
      resolvedHref = item.actor?.username
        ? `/profile/${item.actor.username}`
        : "/connections";
    } else if (item.entity_type === "task") {
      const task = taskMap.get(item.entity_id);
      const proj = task?.projects;
      if (proj?.slug) {
        resolvedHref = `/projects/${proj.slug}/workspace/tasks`;
        projectTitle = proj.title || null;
      } else {
        resolvedHref = resolvedHref || "/projects";
      }
    } else if (item.entity_type === "join_request") {
      const jr = jrMap.get(item.entity_id);
      const proj = jr?.projects;
      if (proj?.slug) {
        resolvedHref =
          item.type === "join_request_received"
            ? `/projects/${proj.slug}/workspace/applications`
            : `/projects/${proj.slug}/workspace`;
        projectTitle = proj.title || null;
      } else {
        resolvedHref = resolvedHref || "/projects";
      }
    } else if (item.entity_type === "project") {
      const proj = projectMap.get(item.entity_id);
      if (proj?.slug) {
        resolvedHref = `/projects/${proj.slug}/workspace`;
        projectTitle = proj.title || null;
      } else {
        resolvedHref = resolvedHref || "/projects";
      }
    } else if (item.entity_type === "conversation") {
      const conv = convMap.get(item.entity_id);
      const proj = conv?.projects;
      if (conv?.type === "project" && proj?.slug) {
        resolvedHref = `/projects/${proj.slug}/workspace/chat`;
        projectTitle = proj.title || null;
      } else if (!resolvedHref && item.entity_id) {
        resolvedHref = `/messages?c=${item.entity_id}`;
      }
    }

    return {
      ...item,
      resolvedHref,
      projectTitle,
    };
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#191B23]">Notifications</h1>
          <p className="mt-1 text-sm text-[#717784]">
            Stay updated with your projects and connections.
          </p>
        </div>

        <Link
          href="/settings"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E8E9EF] bg-white px-3.5 text-xs font-medium text-[#191B23] hover:bg-[#F8F9FC] self-start"
        >
          <Settings className="h-3.5 w-3.5 text-[#717784]" aria-hidden="true" />
          <span>Notification Settings</span>
        </Link>
      </div>

      <NotificationList userId={user.id} initialItems={enrichedItems} />
    </div>
  );
}
