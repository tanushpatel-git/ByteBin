import type { Metadata } from "next";
import LandingView from "@/features/landing/components/LandingView";
import { pageMetadata, SITE_URL } from "@/lib/seo";

export default function HomePage() {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "ByteBin",
    url: SITE_URL,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Web",
    description: "A developer workspace for connecting repositories, exploring code with AI, finding commits, and collaborating with Tlux.",
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <LandingView />
    </>
  );
}

export const metadata: Metadata = pageMetadata({
  title: "Developer workspace for code and AI",
  description:
    "Connect GitHub repositories, explore code with AI, find commits, and collaborate in one developer workspace with ByteBin and Tlux.",
  path: "/",
});
