import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { REFRESH_COOKIE } from "@/lib/session";
import AuthView from "@/features/auth/components/AuthView";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Create your account",
  description: "Create a ByteBin account and start building in your developer workspace.",
  path: "/register",
  noIndex: true,
});

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const cookieStore = await cookies();
  const hasRefresh = Boolean(cookieStore.get(REFRESH_COOKIE)?.value);
  if (hasRefresh) {
    redirect("/dashboard");
  }
  const { error } = await searchParams;
  return <AuthView mode="register" oauthError={error} />;
}
