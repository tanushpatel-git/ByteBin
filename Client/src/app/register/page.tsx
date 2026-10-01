import type { Metadata } from "next";
import AuthView from "@/features/auth/components/AuthView";

export const metadata: Metadata = {
  title: "Create account — ByteBin",
  description: "Create a ByteBin account and start building.",
};

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return <AuthView mode="register" oauthError={error} />;
}
