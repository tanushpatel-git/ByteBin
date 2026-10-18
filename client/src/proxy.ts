import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { REFRESH_COOKIE } from "@/lib/session";

const protectedRoutes = ["/dashboard", "/workspace", "/code"];
const bypassPrefixes = ["/api", "/_next", "/favicon.ico"];

/**
 * Proxy for page navigations only. It cannot verify a signature here (no `node:crypto`, and
 * the access token lives in the browser's memory anyway), so this checks presence of the refresh
 * cookie purely to avoid bouncing anonymous users off protected pages. Login and registration
 * remain reachable when a stale cookie is present; only the auth bootstrap validates a session
 * The real security boundary is the bearer check on every API route.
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

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
