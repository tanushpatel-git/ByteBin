import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { REFRESH_COOKIE } from "@/lib/session";

const protectedRoutes = ["/dashboard", "/workspace"];
const guestOnlyRoutes = ["/login", "/register"];
const bypassPrefixes = ["/api", "/_next", "/favicon.ico"];
