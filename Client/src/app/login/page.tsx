import type { Metadata } from "next";
import AuthView from "@/features/auth/components/AuthView";

export const metadata: Metadata = {
  title: "Log in — ByteBin",
  description: "Log in to your ByteBin developer workspace.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return <AuthView mode="login" oauthError={error} />;
}
