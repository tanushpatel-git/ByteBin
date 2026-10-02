import { TransitionLink as Link } from "@/components/providers/PageTransition";
import ScrollProgress from "@/components/layout/ScrollProgress";
import { ArrowRight, Code2 } from "lucide-react";
import { ReactNode } from "react";

export const CONTENT_WIDTH = "w-[min(100%-48px,1370px)] lm-760:w-[min(100%-32px,680px)]";

type AuthPageShellProps = {
  children: ReactNode;
  ctaHref: string;
  ctaLabel: string;
};

export function PageFrame({ children }: { children: ReactNode }) {
  return (
    <div
      id="top"
      className="relative isolate flex min-h-dvh flex-col bg-[#fbf8ef] font-[family-name:var(--font-geist-sans),Arial,sans-serif] text-[14px] text-[#292822] [&_a]:text-inherit [&_a]:no-underline [&_button]:font-inherit [&_button]:text-inherit focus-visible:[&_a]:outline focus-visible:[&_a]:[outline:3px_solid_#9650f3] focus-visible:[&_a]:outline-offset-4 focus-visible:[&_button]:outline focus-visible:[&_button]:[outline:3px_solid_#9650f3] focus-visible:[&_button]:outline-offset-4 motion-reduce:**:scroll-auto! motion-reduce:**:[animation-duration:.01ms]! motion-reduce:**:duration-[.01ms]!"
    >
      {children}
    </div>
  );
}

export function BrandMark() {
  return (
    <Link href="/" aria-label="ByteBin home" className="inline-flex w-max items-center gap-3 text-[#282722] no-underline">
      <span className="grid size-9 place-items-center border border-[#aaa69c] text-[#282722]">
        <Code2 size={21} strokeWidth={1.8} />
      </span>
      <span className="text-[22px] font-medium tracking-[-.055em]">ByteBin</span>
    </Link>
  );
}

export function AuthPageShell({ children, ctaHref, ctaLabel }: AuthPageShellProps) {
  return (
    <PageFrame>
      <header className="sticky top-0 z-50 shrink-0 border-b border-[#d8d5cc] bg-[#fbf8ef]/95 backdrop-blur-md">
        <div className={`mx-auto grid min-h-[clamp(60px,9vh,82px)] grid-cols-[1fr_auto] items-center gap-4 ${CONTENT_WIDTH}`}>
          <BrandMark />

          <div className="flex items-center justify-self-end gap-3">
            <Link
              href={ctaHref}
              className="inline-flex min-h-11 items-center justify-center gap-2 border border-[#a9a59c] px-5 text-[13px] font-medium text-[#292822] no-underline transition-colors hover:bg-[#eeeadf]"
            >
              {ctaLabel} <ArrowRight size={15} strokeWidth={1.7} />
            </Link>
          </div>
        </div>

        <ScrollProgress />
      </header>

      <main className="flex flex-1 items-start justify-center py-6 sm:items-center">{children}</main>
    </PageFrame>
  );
}
