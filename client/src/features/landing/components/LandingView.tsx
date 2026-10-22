import { PageFrame } from "@/components/layout/AuthPageShell";
import SiteHeader from "./SiteHeader";
import Hero from "./Hero";
import ReelEntrance from "./ReelEntrance";
import BinIndexSection from "./BinIndexSection";

export default function LandingView() {
  return (
    <PageFrame>
      <div className="landing-canvas">
        <ReelEntrance>
          <SiteHeader />
          <main>
            <Hero />
            <BinIndexSection />
          </main>
        </ReelEntrance>
      </div>
    </PageFrame>
  );
}
