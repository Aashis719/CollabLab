"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import Logo from "@/components/shared/Logo";
import Avatar from "@/components/ui/Avatar";
import LogoutButton from "@/components/layout/LogoutButton";

const PUBLIC_NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/discover", label: "Discover Projects" },
  { href: "/#how-it-works", label: "About" },
];

export default function Navbar({ user = null, profile = null }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const displayName =
    profile?.full_name || user?.user_metadata?.full_name || user?.email || "Member";
  const profileLink = profile?.username ? `/profile/${profile.username}` : "/profile/edit";

  return (
    <header className="sticky top-0 z-40 border-b border-[#E8E9EF] bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center shrink-0">
          <Logo height={30} priority />
        </Link>

        <nav className="hidden md:flex items-center gap-6" aria-label="Main navigation">
          {PUBLIC_NAV_LINKS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : item.href === "/discover"
                ? pathname === "/discover"
                : false;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative py-5 text-sm font-medium transition-colors",
                  active
                    ? "text-[#191B23] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-[#7F5AF0]"
                    : "text-[#717784] hover:text-[#191B23]"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          {user ? (
            <>
              <Link
                href="/dashboard"
                className="rounded-lg bg-[#7F5AF0] px-4 py-2 text-sm font-medium text-white hover:bg-[#6B46E5]"
              >
                Dashboard
              </Link>
              <Link
                href={profileLink}
                className="flex items-center gap-2 rounded-lg border border-[#E8E9EF] bg-[#F8F9FC] px-2.5 py-1.5 text-sm font-medium text-[#191B23] hover:border-[#7F5AF0]/40"
              >
                <Avatar
                  src={profile?.avatar_url}
                  name={displayName}
                  size="sm"
                  className="h-6 w-6 text-[10px]"
                />
                <span className="max-w-[140px] truncate">{displayName}</span>
              </Link>
              <LogoutButton />
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex h-9 items-center rounded-lg border border-[#E8E9EF] bg-white px-4 text-sm font-medium text-[#191B23] hover:bg-[#F8F9FC]"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#7F5AF0] px-4 text-sm font-medium text-white transition-colors hover:bg-[#6B46E5]"
              >
                <span>Get Started</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileOpen}
          className="md:hidden rounded-lg p-2 text-[#717784] hover:bg-[#F8F9FC] hover:text-[#191B23] cursor-pointer"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#E8E9EF] bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-1">
            {PUBLIC_NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#191B23] hover:bg-[#F8F9FC]"
              >
                {item.label}
              </Link>
            ))}

            <div className="mt-3 flex flex-col gap-2 border-t border-[#E8E9EF] pt-3">
              {user ? (
                <>
                  <Link
                    href="/dashboard"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg bg-[#7F5AF0] px-4 py-2.5 text-center text-sm font-medium text-white hover:bg-[#6B46E5]"
                  >
                    Go to Dashboard
                  </Link>
                  <LogoutButton variant="outline" className="w-full justify-center" />
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg border border-[#E8E9EF] px-4 py-2.5 text-center text-sm font-medium text-[#191B23]"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg bg-[#7F5AF0] px-4 py-2.5 text-center text-sm font-medium text-white hover:bg-[#6B46E5]"
                  >
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
