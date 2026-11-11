import type { Metadata } from "next";
import LandingView from "@/features/landing/components/LandingView";

export default function HomePage() {
  return <LandingView />;
}

export const metadata: Metadata = {
  title: "ByteBin — Your developer workspace",
  description: "Connect GitHub repositories, explore code with AI, find commits, and collaborate in one workspace with ByteBin and Tlux.",
};
