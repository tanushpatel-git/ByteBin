import { TransitionLink as Link } from "@/components/providers/PageTransition";
import SmoothScroll from "@/components/providers/SmoothScroll";
import SiteHeader from "./SiteHeader";
import Hero from "./Hero";
import BinIndexSection from "./BinIndexSection";
import PlatformOverview from "./PlatformOverview";

export default function LandingView() {
  return (
    <SmoothScroll>
      <div
        id="top"
        className="relative isolate flex min-h-dvh flex-col bg-[#fbf8ef] font-[family-name:var(--font-geist-sans),Arial,sans-serif] text-[14px] text-[#292822] motion-reduce:**:scroll-auto! motion-reduce:**:[animation-duration:.01ms]! motion-reduce:**:duration-[.01ms]! focus-visible:[&_a]:outline focus-visible:[&_a]:[outline:3px_solid_#c1685e] focus-visible:[&_a]:outline-offset-4 focus-visible:[&_button]:outline focus-visible:[&_button]:[outline:3px_solid_#c1685e] focus-visible:[&_button]:outline-offset-4"
      >
        <div className="mx-auto my-2 w-[calc(100%-12px)] max-w-[2000px] overflow-hidden rounded-[25px] border border-[#655a43] bg-[#f5edd9] shadow-[0_12px_48px_rgba(52,45,32,.1)] [background-image:radial-gradient(rgba(79,66,42,.07)_0.65px,transparent 0.7px)] [background-size:6px_6px] sm:my-3 sm:w-[calc(100%-24px)] sm:rounded-[32px]">
          <SiteHeader />
          <main>
            <Hero />
            <BinIndexSection />
            <PlatformOverview />
          </main>
          <footer className="flex flex-col gap-3 border-t border-[#766d57]/50 bg-[#f5edd9] px-6 py-6 text-[9px] text-[#77715f] sm:flex-row sm:items-center sm:justify-between sm:px-10">
            <span className="font-mono font-bold tracking-[.12em]">BYTEBIN / A WORKSPACE FOR BUILDING</span>
            <div className="flex items-center gap-5 font-mono font-semibold tracking-[.08em]">
              <Link href="/docs" className="no-underline hover:text-[#c1685e]">
                HANDBOOK
              </Link>
              <Link href="/login" className="no-underline hover:text-[#c1685e]">
                LOG IN
              </Link>
              <Link href="/register" className="no-underline hover:text-[#c1685e]">
                GET STARTED ↗
              </Link>
            </div>
            <span>© {new Date().getFullYear()} ByteBin</span>
          </footer>
        </div>
      </div>
    </SmoothScroll>
  );
}
