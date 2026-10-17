"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#fbf8ef] px-6 font-[family-name:var(--font-geist-sans),Arial,sans-serif]">
      <section className="w-full max-w-[520px] border border-[#d8d5cc] bg-[#fdfcf8] px-9 py-9">
        <h1 className="m-0 text-[28px] font-normal tracking-[-.05em] text-[#292822]">Something broke on our side</h1>
        <p className="mt-3 mb-0 text-[15px] leading-[1.65] text-[#77736a]">
          The page could not be rendered. Try again, and if it keeps happening the error has been logged.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-7 inline-flex min-h-[52px] cursor-pointer items-center justify-center border border-[#8f8a80] px-6 text-[15px] font-medium text-[#36342e] transition-colors hover:border-[#292822] hover:bg-[#f1eee4]"
        >
          Try again
        </button>
      </section>
    </main>
  );
}
