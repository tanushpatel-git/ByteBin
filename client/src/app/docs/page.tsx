import DocsView from "@/features/docs/components/DocsView";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "ByteBin handbook",
  description: "Explore the ByteBin product guide, CLI walkthrough, AI tools, GitHub workflows, data, and architecture.",
  path: "/docs",
});

export default function DocsPage() {
  return <DocsView />;
}
