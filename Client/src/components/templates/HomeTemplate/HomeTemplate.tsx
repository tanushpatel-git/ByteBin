import Header from "@/components/organisms/Landing/Header";
import Hero from "@/components/organisms/Landing/Hero";

export default function HomeTemplate() {
  return (
    <div
      className="relative isolate overflow-x-clip bg-[#fbf8ef] font-[family-name:var(--font-geist-sans),Arial,sans-serif] text-[14px] text-[#292822] [&_a]:text-inherit [&_a]:no-underline [&_button]:font-inherit [&_button]:text-inherit focus-visible:[&_a]:outline focus-visible:[&_a]:[outline:3px_solid_#9650f3] focus-visible:[&_a]:[outline-offset:4px] focus-visible:[&_button]:outline focus-visible:[&_button]:[outline:3px_solid_#9650f3] focus-visible:[&_button]:[outline-offset:4px] motion-reduce:[&_*]:!scroll-auto motion-reduce:[&_*]:![animation-duration:.01ms] motion-reduce:[&_*]:![transition-duration:.01ms]"
      id="top"
    >
      <Header />
      <main>
        <Hero />
      </main>
    </div>
  );
}
