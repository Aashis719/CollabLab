import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { getWorkspaceBundle } from "@/lib/services/workspace";
import { getConversationMessages } from "@/lib/services/messaging";
import WorkspaceHeader from "@/components/workspace/WorkspaceHeader";
import ChatThread from "@/components/chat/ChatThread";
import Card from "@/components/ui/Card";

export const metadata = {
  title: "Project Workspace — Chat",
};

export default async function WorkspaceChatPage({ params }) {
  const { slug } = await params;
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=/projects/${slug}/workspace/chat`);
  }

  const supabase = await createClient();
  const bundle = await getWorkspaceBundle(supabase, slug, user.id);

  if (!bundle) {
    return (
      <Card className="mx-auto max-w-lg py-12 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#FEE2E2] text-[#DC2626]">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-[#191B23]">Access denied</h1>
        <p className="mt-2 text-sm text-[#717784]">
          Only active project members can access project group chat.
        </p>
        <div className="mt-6">
          <Link
            href="/projects"
            className="inline-flex h-10 items-center rounded-lg bg-[#7F5AF0] px-4 text-sm font-medium text-white hover:bg-[#6B46E5]"
          >
            Back to My Projects
          </Link>
        </div>
      </Card>
    );
  }

  const { data: conversationId } = await supabase.rpc("ensure_project_conversation", {
    p_project_id: bundle.project.id,
  });

  const threadData = conversationId
    ? await getConversationMessages(supabase, conversationId)
    : { members: [], messages: [] };

  return (
    <div className="flex flex-col gap-6">
      <WorkspaceHeader
        project={bundle.project}
        isOwner={bundle.isOwner}
        pendingApplicationsCount={bundle.pendingApplicationsCount}
      />

      {conversationId ? (
        <ChatThread
          conversationId={conversationId}
          conversationType="project"
          title={`${bundle.project.title} — Team Chat`}
          subtitle={`${bundle.members.length} active members · Mention teammates with @username`}
          currentUserId={user.id}
          members={threadData.members}
          initialMessages={threadData.messages}
        />
      ) : (
        <Card>
          <p className="text-sm text-[#717784]">
            Run Migration 009 in Supabase SQL Editor to enable project group chat.
          </p>
        </Card>
      )}
    </div>
  );
}
