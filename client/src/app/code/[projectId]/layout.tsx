import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Project code",
  robots: { index: false, follow: false },
};

export default function ProjectCodeLayout({ children }: { children: React.ReactNode }) {
  return children;
}
