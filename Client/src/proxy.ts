import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { REFRESH_COOKIE } from "@/lib/session";

const protectedRoutes = ["/dashboard", "/workspace"];
const guestOnlyRoutes = ["/login", "/register"];
const bypassPrefixes = ["/api", "/_next", "/favicon.ico"];

/**
 * Edge guard for page navigations only. It cannot verify a signature here (no `node:crypto`, and
 * the access token lives in the browser's memory anyway), so this checks presence of the refresh
 * cookie purely to avoid bouncing signed-in users off the login page. The real security boundary is
 * the bearer check on every API route, which runs regardless of what happens here.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = Boolean(request.cookies.get(REFRESH_COOKIE)?.value);

  const isProtected = protectedRoutes.some((route) => pathname === route || pathname.startsWith(`${route}/`));
  const shouldBypass = bypassPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

  if (shouldBypass) return NextResponse.next();

  if (!hasSession && isProtected) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (hasSession && guestOnlyRoutes.includes(pathname)) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};