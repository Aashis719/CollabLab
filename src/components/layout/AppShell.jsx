"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Bookmark,
  ChevronDown,
  ChevronRight,
  Compass,
  FileText,
  FolderKanban,
  HelpCircle,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Plus,
  Search,
  Settings,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/Toast";
import Logo from "@/components/shared/Logo";
import Avatar from "@/components/ui/Avatar";
import LogoutButton from "@/components/layout/LogoutButton";

const DISCOVER_SUB_ITEMS = [
  { href: "/discover", label: "Projects" },
  { href: "/discover/connections", label: "Connections" },
];

const PRIMARY_NAV_ITEMS = [
  { href: "/projects", label: "My Projects", icon: FolderKanban },
  { href: "/applications", label: "Applications", icon: FileText },
  { href: "/connections", label: "Connections", icon: Users },
  { href: "/messages", label: "Messages", icon: MessageSquare, badgeKey: "messages" },
  { href: "/notifications", label: "Notifications", icon: Bell, badgeKey: "notifications" },
  { href: "/saved", label: "Saved", icon: Bookmark },
];

const FOOTER_NAV_ITEMS = [
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/help", label: "Help & Support", icon: HelpCircle },
];

function SidebarContent({
  pathname,
  displayName,
  subtitle,
  profileLink,
  avatarUrl,
  unreadMessages,
  unreadNotifications,
  discoverOpen,
  onToggleDiscover,
  onNavigate,
}) {
  const isDashboardActive = pathname === "/dashboard";
  const isDiscoverActive =
    pathname === "/discover" || pathname.startsWith("/discover/");

  const badges = {
    messages: unreadMessages,
    notifications: unreadNotifications,
  };

  return (
    <div className="flex h-full flex-col justify-between bg-white px-3.5 py-5">
      <div>
        <Link href="/dashboard" onClick={onNavigate} className="block px-2.5">
          <Logo height={30} priority />
          <p className="mt-1 text-[11px] font-medium text-[#717784]">
            Collaborate. Build. Grow.
          </p>
        </Link>

        <nav className="mt-6 flex flex-col gap-1" aria-label="Workspace navigation">
          {/* Dashboard */}
          <Link
            href="/dashboard"
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
              isDashboardActive
                ? "bg-[#E9E5FF] text-[#6B46E5]"
                : "text-[#717784] hover:bg-[#F8F9FC] hover:text-[#191B23]"
            )}
          >
            <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Dashboard</span>
          </Link>

          {/* Grouped Discover Section (Projects & Connections) */}
          <div>
            <button
              type="button"
              onClick={onToggleDiscover}
              aria-expanded={discoverOpen}
              className={cn(
                "flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer",
                isDiscoverActive
                  ? "bg-[#E9E5FF]/80 text-[#6B46E5]"
                  : "text-[#717784] hover:bg-[#F8F9FC] hover:text-[#191B23]"
              )}
            >
              <span className="flex items-center gap-3">
                <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Discover</span>
              </span>
              {discoverOpen ? (
                <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
            </button>

            {discoverOpen && (
              <div className="ml-5 mt-1 flex flex-col gap-0.5 border-l border-[#E8E9EF] pl-3">
                {DISCOVER_SUB_ITEMS.map((sub) => {
                  const subActive =
                    sub.href === "/discover"
                      ? pathname === "/discover"
                      : pathname === sub.href || pathname.startsWith(`${sub.href}/`);

                  return (
                    <Link
                      key={sub.href}
                      href={sub.href}
                      onClick={onNavigate}
                      className={cn(
                        "flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors",
                        subActive
                          ? "bg-[#E9E5FF] text-[#6B46E5]"
                          : "text-[#717784] hover:bg-[#F8F9FC] hover:text-[#191B23]"
                      )}
                    >
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          subActive ? "bg-[#7F5AF0]" : "bg-[#CBD5E1]"
                        )}
                      />
                      <span>{sub.label}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* Remaining Primary Nav */}
          {PRIMARY_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/projects"
                ? pathname === "/projects" ||
                  pathname.startsWith("/projects/")
                : pathname === item.href || pathname.startsWith(`${item.href}/`);

            const count = item.badgeKey ? badges[item.badgeKey] || 0 : 0;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-[#E9E5FF] text-[#6B46E5]"
                    : "text-[#717784] hover:bg-[#F8F9FC] hover:text-[#191B23]"
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {count > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#EF4444] px-1.5 text-[11px] font-semibold text-white">
                    {count > 99 ? "99+" : count}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom Profile Card & Utility Nav */}
      <div className="mt-6 border-t border-[#E8E9EF] pt-4">
        <Link
          href={profileLink}
          onClick={onNavigate}
          className="flex items-center justify-between gap-2 rounded-xl border border-[#E8E9EF] bg-[#F8F9FC] p-2.5 hover:border-[#7F5AF0]/40 transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar src={avatarUrl} name={displayName} size="md" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#191B23]">
                {displayName}
              </p>
              <p className="truncate text-xs text-[#717784]">{subtitle}</p>
            </div>
          </div>
          <ChevronDown className="h-4 w-4 shrink-0 text-[#717784]" aria-hidden="true" />
        </Link>

        <div className="mt-3 flex flex-col gap-0.5">
          {FOOTER_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-[#E9E5FF] text-[#6B46E5]"
                    : "text-[#717784] hover:bg-[#F8F9FC] hover:text-[#191B23]"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
          <LogoutButton variant="ghost" className="w-full justify-start px-3.5 py-2 text-sm" />
        </div>
      </div>
    </div>
  );
}

export default function AppShell({
  user,
  profile,
  unreadNotifications = 0,
  unreadMessages = 0,
  children,
}) {
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  const router = useRouter();
  const toast = useToast();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [discoverOpen, setDiscoverOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [msgState, setMsgState] = useState({ base: unreadMessages, extra: 0 });

  if (msgState.base !== unreadMessages) {
    setMsgState({ base: unreadMessages, extra: 0 });
  }
  const displayUnreadMessages = msgState.base + msgState.extra;

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    if (!user?.id) return;
    const supabase = createClient();

    const channel = supabase
      .channel(`app-shell-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
        },
        async (payload) => {
          const incoming = payload.new;
          if (!incoming || incoming.sender_id === user.id) return;

          const activeConvId =
            typeof window !== "undefined"
              ? new URLSearchParams(window.location.search).get("c")
              : null;

          const isOnMessagesPage = pathnameRef.current === "/messages";
          const isViewingThisThread =
            isOnMessagesPage && activeConvId === incoming.conversation_id;

          if (!isViewingThisThread) {
            setMsgState((prev) => ({ ...prev, extra: prev.extra + 1 }));

            if (!isOnMessagesPage) {
              let senderName = "a collaborator";
              try {
                const { data: senderProfile } = await supabase
                  .from("profiles")
                  .select("full_name")
                  .eq("id", incoming.sender_id)
                  .maybeSingle();
                if (senderProfile?.full_name) {
                  senderName = senderProfile.full_name;
                }
              } catch {
                // Fallback to generic sender label if profile lookup fails
              }

              const preview =
                incoming.content && incoming.content.length > 72
                  ? `${incoming.content.slice(0, 72)}...`
                  : incoming.content || "You have received a new message.";

              toast.info(`New message from ${senderName}`, preview);
            }
            router.refresh();
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const notif = payload.new;
          if (!notif || notif.type === "new_message") return;
          if (!notif.is_read && pathnameRef.current !== "/notifications") {
            toast.info(notif.title || "New notification", notif.body || undefined);
          }
          router.refresh();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const notif = payload.new;
          if (notif?.type === "new_message") return;
          router.refresh();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, router, toast]);

  const displayName =
    profile?.full_name || user?.user_metadata?.full_name || user?.email || "Member";
  const subtitle =
    profile?.headline || (profile?.username ? `@${profile.username}` : "Collaborator");
  const profileLink = profile?.username ? `/profile/${profile.username}` : "/profile/edit";

  function handleSearchSubmit(event) {
    event.preventDefault();
    const q = searchQuery.trim();
    router.push(q ? `/discover?q=${encodeURIComponent(q)}` : "/discover");
  }

  return (
    <div className="flex min-h-screen bg-[#F8F9FC]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-[#E8E9EF] bg-white">
        <div className="sticky top-0 h-screen overflow-y-auto">
          <SidebarContent
            pathname={pathname}
            displayName={displayName}
            subtitle={subtitle}
            profileLink={profileLink}
            avatarUrl={profile?.avatar_url}
            unreadMessages={displayUnreadMessages}
            unreadNotifications={unreadNotifications}
            discoverOpen={discoverOpen}
            onToggleDiscover={() => setDiscoverOpen((prev) => !prev)}
          />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#191B23]/40"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] border-r border-[#E8E9EF] bg-white shadow-xl overflow-y-auto">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
              className="absolute right-3 top-4 rounded-lg p-1.5 text-[#717784] hover:bg-[#F8F9FC]"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent
              pathname={pathname}
              displayName={displayName}
              subtitle={subtitle}
              profileLink={profileLink}
              avatarUrl={profile?.avatar_url}
              unreadMessages={displayUnreadMessages}
              unreadNotifications={unreadNotifications}
              discoverOpen={discoverOpen}
              onToggleDiscover={() => setDiscoverOpen((prev) => !prev)}
              onNavigate={() => setSidebarOpen(false)}
            />
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#E8E9EF] bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-[#717784] hover:bg-[#F8F9FC] lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <form
              onSubmit={handleSearchSubmit}
              className="relative w-full max-w-lg"
              role="search"
            >
              <Search
                className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-[#717784]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search projects, people, or skills..."
                aria-label="Search projects"
                className="h-9 w-full rounded-xl border border-[#E8E9EF] bg-[#F8F9FC] pl-10 pr-3 text-sm text-[#191B23] placeholder:text-[#717784] focus:border-[#7F5AF0] focus:bg-white"
              />
            </form>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/notifications"
              aria-label="Notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-full text-[#717784] hover:bg-[#F8F9FC] hover:text-[#191B23]"
            >
              <Bell className="h-5 w-5" aria-hidden="true" />
              {unreadNotifications > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#EF4444]" />
              )}
            </Link>

            {/* <Link
              href="/projects/new"
              className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#7F5AF0] px-3.5 text-sm font-medium text-white hover:bg-[#6B46E5]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create Project</span>
            </Link> */}

            <Link
              href={profileLink}
              aria-label="Open your profile"
              className="flex items-center gap-1 rounded-full"
            >
              <Avatar src={profile?.avatar_url} name={displayName} size="sm" />
            </Link>
          </div>
        </header>

        <main className="flex-1 px-4 py-7 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
