import { TransitionLink as Link } from "@/components/providers/PageTransition";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#fbf8ef] px-6 font-[family-name:var(--font-geist-sans),Arial,sans-serif]">
      <section className="w-full max-w-[520px] border border-[#d8d5cc] bg-[#fdfcf8] px-9 py-9">
        <p className="m-0 text-[13px] font-medium text-[#6d695f]">404</p>
        <h1 className="mt-3 mb-0 text-[28px] font-normal tracking-[-.05em] text-[#292822]">This page isn&apos;t in the bin</h1>
        <p className="mt-3 mb-0 text-[15px] leading-[1.65] text-[#77736a]">
          The link may be broken, or the page may have moved. Head back home and pick up where you left off.
        </p>
        <Link
          href="/"
          className="mt-7 inline-flex min-h-[52px] items-center justify-center border border-[#8f8a80] px-6 text-[15px] font-medium text-[#36342e] no-underline transition-colors hover:border-[#292822] hover:bg-[#f1eee4]"
        >
          Back home
        </Link>
      </section>
    </main>
  );
}
