import { TransitionLink as Link } from "@/components/providers/PageTransition";
import { ArrowDown, ArrowRight, ArrowUpRight, Code2, GitBranch, Sparkles } from "lucide-react";
import ByteBuddy from "./ByteBuddy";
import HighlightsGrid from "./HighlightsGrid";

const chapters = [
  { number: "01", label: "REPOSITORIES", href: "#library" },
  { number: "02", label: "T L U X   A I", href: "#ai-tools" },
  { number: "03", label: "THE WORKFLOW", href: "#how-it-works" },
];

export default function Hero() {
  return (
    <>
      <section id="home" className="relative isolate min-h-[760px] overflow-hidden border-b border-[#786e59]/50 px-5 pb-8 pt-7 sm:px-9 sm:pt-10 lg:min-h-[min(980px,calc(100svh-72px))] lg:px-12 lg:pt-8">
        <h1 className="sr-only">Build with context. Your code, AI, and projects together in ByteBin.</h1>

        <div className="absolute left-6 top-5 flex items-center gap-2 font-mono text-[9px] font-bold tracking-[.13em] text-[#39372e] sm:left-10 sm:top-8">
          <span className="inline-flex items-center gap-[2px]" aria-hidden="true">{Array.from({ length: 22 }, (_, i) => <i key={i} className={`h-[14px] bg-[#302e27] ${i % 5 === 0 ? "w-[3px]" : i % 3 === 0 ? "w-[1px]" : "w-[2px]"}`} />)}</span>
          <span>PROJECT / 001</span>
        </div>

        <div className="absolute right-6 top-5 z-20 flex items-center gap-2 font-mono text-[9px] font-bold tracking-[.13em] text-[#39372e] sm:right-10 sm:top-8">
          <span className="hidden sm:inline">WORKSPACE STATUS</span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#989078] bg-[#f7efdc]/80 px-2.5 py-1.5"><i className="size-1.5 rounded-full bg-[#71866e]" /> READY TO BUILD</span>
        </div>

        <div className="relative z-10 mx-auto mt-12 max-w-[520px] text-center lg:hidden">
          <p className="mb-3 text-[9px] font-bold uppercase tracking-[.2em] text-[#bc645e]">Your ideas, with room to grow</p>
          <p className="m-0 font-[family-name:Impact,Haettenschweiler,'Arial_Narrow_Bold',sans-serif] text-[clamp(62px,15vw,112px)] leading-[.77] font-black tracking-[-.055em] text-[#161613]">BUILD WITH<br /><span className="text-[#6b879d]">CONTEXT</span></p>
        </div>

        <div className="pointer-events-none absolute left-[2.5%] top-[23%] z-0 hidden select-none lg:block">
          <p className="m-0 origin-left scale-x-[.84] font-[family-name:Impact,Haettenschweiler,'Arial_Narrow_Bold',sans-serif] text-[clamp(110px,15.2vw,245px)] leading-[.73] font-black tracking-[-.075em] text-[#11110f]">BUILD</p>
        </div>
        <div className="pointer-events-none absolute right-[2.5%] top-[20%] z-0 hidden w-[43%] select-none text-right lg:block">
          <p className="m-0 origin-right scale-x-[.82] font-[family-name:Impact,Haettenschweiler,'Arial_Narrow_Bold',sans-serif] text-[clamp(96px,12vw,190px)] leading-[.78] font-black tracking-[-.075em] text-[#11110f]">WITH</p>
          <p className="mt-3 mb-0 origin-right scale-x-[.82] font-[family-name:Impact,Haettenschweiler,'Arial_Narrow_Bold',sans-serif] text-[clamp(62px,7.5vw,124px)] leading-[.82] font-black tracking-[-.065em] text-[#11110f]">CONTEXT.</p>
        </div>

        <div className="relative z-10 mx-auto mt-1 h-[430px] w-[min(100%,440px)] sm:h-[520px] sm:w-[min(100%,510px)] lg:absolute lg:inset-x-0 lg:top-[5%] lg:mt-0 lg:h-[91%] lg:w-[min(62vw,760px)]">
          <ByteBuddy />
        </div>

        <div className="pointer-events-none absolute left-[60%] top-[17%] z-20 hidden items-center gap-3 lg:flex">
          <span className="relative block h-px w-[5vw] bg-[#555044]/70"><i className="absolute -right-1 -top-[4px] size-[9px] rounded-full border-2 border-[#c66a60] bg-[#f7efdc]" /></span>
          <span className="max-w-[150px] rounded-[3px] border border-[#918873] bg-[#f8f1df]/90 px-3 py-2 text-[9px] leading-[1.5] tracking-[.06em] text-[#48453a]"><b className="block font-mono text-[#c66a60]">LOOK CLOSER.</b> YOUR REPO IS THE CONTEXT.</span>
        </div>

        <div className="absolute bottom-8 left-5 z-20 hidden w-[min(245px,22vw)] xl:block">
          <p className="mb-4 max-w-[220px] font-serif text-[17px] italic leading-[1.25] text-[#605d51]">“Good work starts when the whole project is in view.”</p>
          <div className="border border-[#887f69] bg-[#f9f2df]/75 p-1.5">
            {chapters.map((chapter, index) => (
              <a key={chapter.number} href={chapter.href} className={`flex min-h-8 items-center justify-between px-2 text-[8px] font-bold tracking-[.09em] no-underline transition-colors ${index === 1 ? "bg-[#d7796e] text-[#fff7e5]" : "text-[#555144] hover:bg-[#e9dfc7]"}`}>
                <span>{chapter.number} / {chapter.label}</span>{index === 1 && <ArrowRight size={12} />}
              </a>
            ))}
          </div>
        </div>

        <div className="absolute bottom-9 right-5 z-20 hidden w-[190px] border-t border-[#827963] pt-3 text-[#555144] xl:block">
          <p className="mb-2 font-mono text-[8px] font-bold tracking-[.16em] text-[#bd655c]">// INSIDE BYTEBIN</p>
          <div className="grid grid-cols-[24px_1fr] gap-x-2 gap-y-2 text-[9px]">
            <Code2 size={14} /><span>YOUR CODEBASE</span>
            <Sparkles size={14} /><span>AI WITH CONTEXT</span>
            <GitBranch size={14} /><span>WORK THAT CONNECTS</span>
          </div>
        </div>

        <Link href="/register" aria-label="Enter ByteBin and create your workspace" className="group relative z-30 mx-auto mt-3 grid size-[84px] rotate-[-4deg] place-items-center rounded-full border-[3px] border-[#302b22] bg-[#db786e] text-center text-[8px] font-black uppercase leading-[1.05] tracking-[.08em] text-[#fff7e7] no-underline shadow-[0_5px_0_#6c5540] transition duration-200 hover:rotate-0 hover:bg-[#cb665e] hover:shadow-[0_3px_0_#6c5540] sm:size-[96px] sm:text-[9px] lg:absolute lg:bottom-[4.5%] lg:left-1/2 lg:mx-0 lg:mt-0 lg:size-[120px] lg:-translate-x-1/2 lg:rotate-[-7deg] lg:text-[11px] lg:shadow-[0_6px_0_#6c5540]">
          <span>ENTER<br />THE<br />WORKSPACE <ArrowUpRight size={15} className="mx-auto mt-1 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></span>
        </Link>

        <div className="relative z-20 mx-auto mt-1 grid max-w-[510px] grid-cols-3 gap-2 text-center xl:hidden">
          {chapters.map(({ number, label, href }) => <a key={number} href={href} className="border border-[#928a75] bg-[#f9f2df]/80 px-2 py-2 text-[8px] font-bold tracking-[.08em] text-[#514e43] no-underline">{number} / {label}</a>)}
        </div>

        <a href="#features" className="absolute bottom-7 left-1/2 z-20 hidden -translate-x-1/2 items-center gap-2 font-mono text-[8px] font-bold tracking-[.18em] text-[#585446] no-underline transition hover:text-[#c4655d] lg:flex">SCROLL TO EXPLORE <ArrowDown size={13} /></a>
        <div className="absolute right-2 top-[33%] z-20 hidden h-[260px] flex-col items-center justify-between font-mono text-[8px] text-[#575345] xl:flex"><span>01</span><span className="h-[175px] w-px bg-[#807761]" /><span className="size-2 rounded-full border-2 border-[#ca6e63] bg-[#f5edd9]" /><span>03</span></div>
      </section>

      <HighlightsGrid />
    </>
  );
}
