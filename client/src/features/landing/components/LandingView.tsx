import { PageFrame } from "@/components/layout/AuthPageShell";
import SiteHeader from "./SiteHeader";
import Hero from "./Hero";
import ReelEntrance from "./ReelEntrance";

export default function LandingView() {
  return (
    <PageFrame>
      <ReelEntrance>
        <SiteHeader />
        <main>
          <Hero />
        </main>
      </ReelEntrance>
    </PageFrame>
  );
}
