import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/auth.config";
import { getPortalPathForRole, isOwnerEmail } from "@/lib/auth-constants";
import type { UserRole } from "@/types/fitsync";

const { auth } = NextAuth(authConfig);

export const proxy = auth((req) => {
  const { pathname } = req.nextUrl;

  // Allow Auth.js endpoints, health check, public pricing, and Next internals
  if (
    pathname.startsWith("/api/auth") ||
    pathname === "/api/health" ||
    pathname === "/pricing" ||
    pathname === "/subscriptions" ||
    pathname.startsWith("/_next")
  ) {
    return NextResponse.next();
  }

  // Let API routes handle their own JSON 401/403 via requireAuth/requireRole
  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  const user = req.auth?.user;
  const isAuthenticated = Boolean(user?.email);

  if (!isAuthenticated) {
    if (pathname === "/login") {
      return NextResponse.next();
    }
    const loginUrl = new URL("/login", req.url);
    return NextResponse.redirect(loginUrl);
  }

  const effectiveRole: UserRole = isOwnerEmail(user?.email)
    ? "admin"
    : user?.role === "trainer"
      ? "trainer"
      : "member";

  const homePortal = getPortalPathForRole(effectiveRole);

  // Authenticated users visiting / or /login go straight to their role's portal
  if (pathname === "/" || pathname === "/login") {
    return NextResponse.redirect(new URL(homePortal, req.url));
  }

  // Strict RBAC portal boundary checks
  if (pathname.startsWith("/admin") && effectiveRole !== "admin") {
    return NextResponse.redirect(new URL(homePortal, req.url));
  }

  if (pathname.startsWith("/trainer") && effectiveRole !== "trainer") {
    return NextResponse.redirect(new URL(homePortal, req.url));
  }

  if (pathname.startsWith("/member") && effectiveRole !== "member") {
    return NextResponse.redirect(new URL(homePortal, req.url));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
