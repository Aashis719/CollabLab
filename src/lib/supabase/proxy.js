import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/projects",
  "/profile/edit",
  "/connections",
  "/messages",
  "/notifications",
  "/settings",
  "/saved",
  "/help",
  "/network",
  "/applications",
];

const AUTH_GUEST_ONLY_ROUTES = ["/login", "/register", "/forgot-password"];

function isProtectedPath(pathname) {
  // Public project details (/projects/[slug]) are viewable by visitors unless private (enforced by RLS).
  // Protected project routes are /projects (My Projects), /projects/new, and /projects/[slug]/workspace|edit.
  if (pathname === "/projects" || pathname === "/projects/new") {
    return true;
  }

  if (/^\/projects\/[^/]+\/(workspace|edit)(\/|$)/.test(pathname)) {
    return true;
  }

  return PROTECTED_PREFIXES.some(
    (prefix) =>
      prefix !== "/projects" &&
      (pathname === prefix || pathname.startsWith(`${prefix}/`))
  );
}

function isGuestOnlyAuthPath(pathname) {
  return AUTH_GUEST_ONLY_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
}

export async function updateSession(request) {
  let supabaseResponse = NextResponse.next({ request });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return supabaseResponse;
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname, search } = request.nextUrl;

  if (!user && isProtectedPath(pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (user && isGuestOnlyAuthPath(pathname)) {
    const dashboardUrl = request.nextUrl.clone();
    dashboardUrl.pathname = "/dashboard";
    dashboardUrl.search = "";
    return NextResponse.redirect(dashboardUrl);
  }

  return supabaseResponse;
}
