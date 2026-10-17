import type { Metadata } from "next";
import LandingView from "@/features/landing/components/LandingView";

export default function HomePage() {
  return <LandingView />;
}

export const metadata: Metadata = {
  title: "ByteBin — Build Better, Together",
  description: "Explore repositories, understand code, and make your next idea real with ByteBin.",
};
