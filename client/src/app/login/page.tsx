import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { REFRESH_COOKIE } from "@/lib/session";
import AuthView from "@/features/auth/components/AuthView";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Log in",
  description: "Log in to your ByteBin developer workspace.",
  path: "/login",
  noIndex: true,
});

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const cookieStore = await cookies();
  const hasRefresh = Boolean(cookieStore.get(REFRESH_COOKIE)?.value);
  if (hasRefresh) {
    redirect("/dashboard");
  }
  const { error } = await searchParams;
  return <AuthView mode="login" oauthError={error} />;
}
