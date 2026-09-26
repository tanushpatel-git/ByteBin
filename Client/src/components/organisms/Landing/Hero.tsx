"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ArrowDownLeft, ArrowDownRight, ArrowRight, Play, Sparkles } from "lucide-react";
import Artwork from "./Artwork";

const H1_SPAN = "relative z-0 whitespace-nowrap";

export default function Hero() {
  const reduceMotion = useReducedMotion();

  return (
    <section className="relative mx-auto grid w-[min(100%-64px,1280px)] min-h-[clamp(650px,calc(100svh-74px),820px)] grid-cols-1 grid-rows-1 place-items-center overflow-hidden border-b border-[#b8b3ac] pt-[64px] pb-[45px] lm-760:w-[min(100%-28px,600px)] lm-760:min-h-[660px] lm-760:grid-rows-[auto_auto_auto] lm-760:gap-0 lm-760:pt-[65px] lm-760:pb-[58px]" id="home">
      <a className="absolute top-[13%] right-[8%] z-[2] flex rotate-[12deg] items-center gap-2.5 rounded-[999px] border border-[#d7b36e] bg-[#f7e7c4] pt-2 pr-[18px] pb-2 pl-2 shadow-[0_3px_0_rgba(150,106,40,0.14)] lm-760:top-[4%] lm-760:right-[2%] lm-760:gap-1.5 lm-760:pt-[5px] lm-760:pr-2.5 lm-760:pb-[5px] lm-760:pl-[5px]" href="/register"><span className="grid size-[47px] flex-none place-items-center rounded-full border border-[#c79439] bg-[#f2d18c] lm-760:size-[33px]"><Play size={15} fill="currentColor" /></span><b className="text-[9px] leading-[1.35] tracking-[.04em] lm-760:text-[7px]">WATCH OUR<br />PRODUCT TOUR</b></a>
      <span aria-hidden="true" className="absolute top-[20%] left-[12%] size-[61px] bg-[repeating-conic-gradient(from_0deg,#cc5834_0deg_7deg,transparent_7deg_14deg)] [clip-path:circle(48%)] lm-760:top-[19%] lm-760:left-[2%] lm-760:size-[38px]" />
      <span aria-hidden="true" className="absolute bottom-[18%] left-[7%] z-0 grid size-[68px] rotate-[-28deg] place-items-center rounded-full border border-[#9e9992] text-[#a4a09b] before:absolute before:top-[60px] before:left-[40px] before:h-[52px] before:w-[120px] before:rotate-[-13deg] before:rounded-[0_0_70%_50%] before:border-b before:border-[#aaa59e] before:content-[''] lm-760:bottom-[10%] lm-760:left-[1%] lm-760:size-[46px] lm-760:before:top-[40px] lm-760:before:left-[27px] lm-760:before:h-[33px] lm-760:before:w-[70px]"><Sparkles size={23} /></span>
      <span aria-hidden="true" className="absolute right-[8%] bottom-[14%] z-0 grid h-[62px] w-[52px] rotate-[45deg] place-items-center rounded-[54%_0_54%_0] border border-[#caa15c] bg-[#f1dfb7] text-[28px] text-[#c89d52] after:absolute after:top-[60px] after:left-[24px] after:h-[92px] after:w-px after:origin-top after:rotate-[-45deg] after:bg-[#aaa59e] after:content-[''] lm-760:right-[3%] lm-760:bottom-[8%] lm-760:h-[45px] lm-760:w-[38px] lm-760:text-[20px]">✳</span>

      <motion.div className="relative z-[1] w-full max-w-[1220px] self-center px-0 text-center" initial={reduceMotion ? false : { opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={reduceMotion ? { duration: 0 } : { duration: .65, ease: [0.22, 1, 0.36, 1] }}>
        <span className="mb-[17px] inline-flex items-center gap-2 text-[9px] font-extrabold tracking-[.12em] text-[#55514c]"><span className="size-[7px] rounded-full bg-[#d0562e]" /> A WORKSPACE FOR PEOPLE WHO BUILD</span>
        <h1 className="mx-auto my-[18px] grid max-w-none justify-items-center gap-px font-[family-name:var(--font-geist-sans),Arial,sans-serif] text-[clamp(56px,8.05vw,112px)] leading-[.88] font-[950] tracking-[-.075em] text-[#090909] lm-760:gap-[5px] lm-760:text-[clamp(39px,10.7vw,72px)] lm-760:leading-[.94] lm-430:text-[clamp(35px,10.3vw,45px)]">
          <span className={H1_SPAN}>BUILD &amp; SHIP</span>
          <span className={H1_SPAN}>CODE FASTER</span>
          <span className={`${H1_SPAN} flex items-center justify-center gap-[clamp(12px,2vw,24px)] lm-430:!whitespace-normal lm-760:gap-[7px]`}>THAN EVER <span className="inline-flex items-center pl-[8px] lm-760:pl-[3px]" aria-label="Made for every kind of developer"><i className="block h-[clamp(39px,4.2vw,58px)] w-[clamp(39px,4.2vw,58px)] overflow-hidden -ml-[9px] rounded-full border-[3px] border-[#fffefa] bg-[#eae4da] lm-760:size-[32px] lm-760:-ml-[7px] lm-760:border-2"><Artwork className="size-full" crop="bot" /></i><i className="block h-[clamp(39px,4.2vw,58px)] w-[clamp(39px,4.2vw,58px)] overflow-hidden -ml-[9px] rounded-full border-[3px] border-[#fffefa] bg-[#eae4da] lm-760:size-[32px] lm-760:-ml-[7px] lm-760:border-2"><Artwork className="size-full" crop="botLaptop" /></i><i className="block h-[clamp(39px,4.2vw,58px)] w-[clamp(39px,4.2vw,58px)] overflow-hidden -ml-[9px] rounded-full border-[3px] border-[#fffefa] bg-[#eae4da] lm-760:size-[32px] lm-760:-ml-[7px] lm-760:border-2"><Artwork className="size-full" crop="botCode" /></i></span></span>
          <span className={`${H1_SPAN} text-[#b9d0c0]`}>WITH BYTEBIN.</span>
        </h1>
        <span aria-hidden="true" className="absolute top-[41%] right-[21%] z-[2] grid h-[58px] w-[83px] rotate-[-9deg] place-items-center rounded-[44%_56%_45%_55%/58%_42%_58%_42%] border-2 border-[#a53b1c] bg-[#d65b31] text-[11px] leading-none font-[950] text-[#21120d] shadow-[0_3px_0_rgba(116,44,24,0.18)] lm-760:top-[39%] lm-760:right-[4%] lm-760:h-[44px] lm-760:w-[60px] lm-760:text-[8px] lm-430:top-[36%] lm-430:right-0">AI<br />ASSIST</span>
        <p className="mx-auto mt-[22px] mb-[22px] max-w-[480px] text-[13px] leading-[1.65] text-[#55544f] lm-760:mt-[23px] lm-760:mb-[17px] lm-760:max-w-[390px] lm-760:text-[12px]">From your first repo to your next big idea, explore code, work with AI, and ship changes with confidence.</p>
        <a className="relative mt-1 inline-flex min-h-[55px] min-w-[208px] flex-col items-center justify-center gap-[13px] text-[9px] font-[850] tracking-[.045em] no-underline before:absolute before:inset-x-0 before:top-0 before:bottom-[14px] before:border before:border-[#a7a29c] before:content-[''] after:absolute after:inset-x-0 after:top-[-3px] after:bottom-[11px] after:pointer-events-none after:bg-[linear-gradient(#8a857f,#8a857f)_left_top/6px_1px_no-repeat,linear-gradient(#8a857f,#8a857f)_left_top/1px_6px_no-repeat,linear-gradient(#8a857f,#8a857f)_right_top/6px_1px_no-repeat,linear-gradient(#8a857f,#8a857f)_right_top/1px_6px_no-repeat,linear-gradient(#8a857f,#8a857f)_left_bottom/6px_1px_no-repeat,linear-gradient(#8a857f,#8a857f)_left_bottom/1px_6px_no-repeat,linear-gradient(#8a857f,#8a857f)_right_bottom/6px_1px_no-repeat,linear-gradient(#8a857f,#8a857f)_right_bottom/1px_6px_no-repeat] after:content-[''] [&_svg]:absolute [&_svg]:top-[58px] [&_svg]:stroke-[2.7] [&_svg]:text-[#c74e32] [&_svg]:transition-[transform_.2s_ease] hover:[&_svg]:translate-x-[4px]" href="/register"><span>START BUILDING FREE</span><ArrowRight size={16} /></a>
        <span aria-hidden="true"><ArrowDownLeft size={28} /></span>
        <a className="hidden" href="/register">Discover a better way to build <ArrowDownRight size={14} /></a>
      </motion.div>
    </section>
  );
}
