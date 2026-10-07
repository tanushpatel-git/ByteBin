import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { REFRESH_COOKIE } from "@/lib/session";
import AuthView from "@/features/auth/components/AuthView";

export const metadata: Metadata = {
  title: "Log in — ByteBin",
  description: "Log in to your ByteBin developer workspace.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const cookieStore = await cookies();
  const hasRefresh = Boolean(cookieStore.get(REFRESH_COOKIE)?.value);
  if (hasRefresh) {
    redirect("/dashboard");
  }
  const { error } = await searchParams;
  return <AuthView mode="login" oauthError={error} />;
}
