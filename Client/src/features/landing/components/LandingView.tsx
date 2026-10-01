import { PageFrame } from "@/components/layout/AuthPageShell";
import SiteHeader from "./SiteHeader";
import Hero from "./Hero";

export default function LandingView() {
  return (
    <PageFrame>
      <SiteHeader />
      <main>
        <Hero />
      </main>
    </PageFrame>
  );
}
