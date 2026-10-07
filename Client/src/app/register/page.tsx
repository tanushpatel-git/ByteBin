import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { REFRESH_COOKIE } from "@/lib/session";
import AuthView from "@/features/auth/components/AuthView";

export const metadata: Metadata = {
  title: "Create account — ByteBin",
  description: "Create a ByteBin account and start building.",
};

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const cookieStore = await cookies();
  const hasRefresh = Boolean(cookieStore.get(REFRESH_COOKIE)?.value);
  if (hasRefresh) {
    redirect("/dashboard");
  }
  const { error } = await searchParams;
  return <AuthView mode="register" oauthError={error} />;
}
