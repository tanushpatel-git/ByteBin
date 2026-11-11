import type { Metadata } from "next";
import DocsView from "@/features/docs/components/DocsView";

export const metadata: Metadata = {
  title: "ByteBin handbook",
  description: "How ByteBin works: product guides, CLI help, AI memory, services, data, and architecture.",
};

export default function DocsPage() {
  return <DocsView />;
}
