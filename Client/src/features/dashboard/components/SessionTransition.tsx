"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Code2, LockKeyhole } from "lucide-react";

const ui = {
  screen: "fixed inset-0 z-[2000] isolate grid min-h-screen grid-rows-[auto_1fr_auto] overflow-hidden bg-[#FFFEFA] p-[clamp(22px,4vw,52px)] text-[#10131b]",
  glow: "pointer-events-none absolute left-1/2 top-[52%] -z-10 aspect-square w-[min(76vw,760px)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(217,255,132,.26),rgba(217,255,132,0)_68%)]",
  brand: "flex items-center gap-2.5 text-[17px] font-medium tracking-[-.5px]",
  brandMark: "grid size-[34px] place-items-center rounded-[7px] border border-[#c9cbbd]",
  brandMeta: "ml-auto text-[9px] font-semibold tracking-[1.4px] text-[#7c7e73]",
  content: "w-full max-w-[660px] justify-self-center self-center py-[clamp(24px,5vw,58px)] text-center",
  eyebrow: "inline-flex items-center gap-2 text-[10px] font-semibold tracking-[1.6px] text-[#77796f]",
  eyebrowDot: "size-1.5 rounded-full bg-[#8c9673] shadow-[0_0_0_4px_#8c96731c]",
  title: "mt-[17px] text-[clamp(30px,5vw,52px)] font-medium leading-[1.08] tracking-[-2px] max-[520px]:tracking-[-1.2px]",
  description: "mt-[13px] text-[clamp(12px,1.4vw,15px)] text-[#73766d]",
  connection: "mx-auto mt-[clamp(30px,5vw,52px)] grid grid-cols-[minmax(150px,1fr)_minmax(90px,.75fr)_minmax(170px,1fr)] items-center gap-[clamp(12px,2.5vw,25px)] max-[520px]:max-w-[350px] max-[520px]:grid-cols-1 max-[520px]:gap-3",
  endpoint: "flex min-h-[86px] items-center gap-3 rounded-xl border border-[#e1e1d7] bg-white/75 p-[15px] text-left shadow-[0_14px_44px_#10131b08] max-[520px]:min-h-[72px]",
  endpointIcon: "grid size-[38px] shrink-0 place-items-center rounded-full bg-[#f0efe5] text-[#59634b]",
  endpointText: "grid min-w-0 gap-1.5",
  endpointLabel: "whitespace-nowrap text-[8px] font-semibold tracking-[.9px] text-[#87897e]",
  endpointValue: "whitespace-nowrap text-xs font-medium text-[#34362e]",
  link: "relative flex h-[30px] items-center overflow-hidden max-[520px]:mx-auto max-[520px]:h-[30px] max-[520px]:w-[110px] max-[520px]:justify-center",
  linkLine: "h-px w-full bg-[repeating-linear-gradient(90deg,#bfc2b4_0_5px,transparent_5px_10px)]",
  packet: "absolute left-0 grid size-7 place-items-center rounded-full border border-[#d4d7c8] bg-[#fffefa] text-[#657052] shadow-[0_3px_10px_#10131b10] max-[520px]:left-0",
  progress: "mx-auto mt-[35px] h-[3px] w-[min(380px,76%)] overflow-hidden rounded bg-[#e9e9df]",
  progressFill: "block h-full w-full origin-left rounded bg-[#899271]",
  status: "mt-[14px] flex items-center justify-center gap-2 text-[11px] text-[#77796f]",
  pulse: "size-1.5 animate-pulse rounded-full bg-[#8a9670] motion-reduce:animate-none",
  footer: "flex items-center justify-between gap-3 text-[9px] text-[#929388] max-[520px]:text-[8px]",
  footerBrand: "flex items-center gap-2 tracking-[1px]",
  footerDot: "size-[3px] rounded-full bg-[#a4a693]",
};

export function SessionTransition({ state }: { state: "connecting" | "redirecting" }) {
  const reduceMotion = useReducedMotion();
  const redirecting = state === "redirecting";

  return (
    <motion.main
      className={ui.screen}
      role="status"
      aria-live="polite"
      aria-busy={!redirecting}
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 1.02 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: reduceMotion ? 0.01 : 0.35, ease: [0.22, 1, 0.36, 1] }}
    >
      <motion.div className={ui.glow} aria-hidden="true" animate={reduceMotion ? undefined : { scale: [1, 1.08, 1], opacity: [0.35, 0.65, 0.35] }} transition={reduceMotion ? undefined : { duration: 4, repeat: Infinity, ease: "easeInOut" }} />
      <header className={ui.brand}><span className={ui.brandMark}><Code2 size={18} strokeWidth={1.8} /></span><span>ByteBin</span><small className={ui.brandMeta}>SECURE SESSION</small></header>
      <div className={ui.content}>
        <motion.div className={ui.eyebrow} initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}><span className={ui.eyebrowDot} />{redirecting ? "SESSION ENDED" : "WELCOME BACK"}</motion.div>
        <motion.h1 className={ui.title} initial={reduceMotion ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduceMotion ? 0 : 0.08 }}>{redirecting ? "Your session needs a fresh sign in." : "Connecting your session."}</motion.h1>
        <motion.p className={ui.description} initial={reduceMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduceMotion ? 0 : 0.14 }}>{redirecting ? "Taking you to the sign-in page now." : "Checking your secure sign-in before opening your dashboard."}</motion.p>
        <motion.div className={ui.connection} initial={reduceMotion ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduceMotion ? 0 : 0.2, duration: 0.35 }}>
          <div className={ui.endpoint}><span className={ui.endpointIcon}><Code2 size={19} /></span><span className={ui.endpointText}><small className={ui.endpointLabel}>YOUR BROWSER</small><strong className={ui.endpointValue}>ByteBin app</strong></span></div>
          <div className={ui.link} aria-hidden="true"><span className={ui.linkLine} />{!redirecting && <motion.span className={ui.packet} animate={reduceMotion ? undefined : { x: [0, 96, 0] }} transition={reduceMotion ? undefined : { duration: 1.8, repeat: Infinity, ease: "easeInOut" }}><LockKeyhole size={14} /></motion.span>}</div>
          <div className={ui.endpoint}><span className={`${ui.endpointIcon} bg-[#eef1e5]`}><LockKeyhole size={18} /></span><span className={ui.endpointText}><small className={ui.endpointLabel}>AUTH SERVICE</small><strong className={ui.endpointValue}>{redirecting ? "Sign in required" : "Verifying session"}</strong></span></div>
        </motion.div>
        {!redirecting && <div className={ui.progress} aria-hidden="true"><motion.span className={ui.progressFill} initial={reduceMotion ? false : { scaleX: 0 }} animate={reduceMotion ? { scaleX: 0.45 } : { scaleX: [0.08, 0.7, 0.38, 0.94] }} transition={reduceMotion ? { duration: 0.01 } : { duration: 2.3, repeat: Infinity, ease: "easeInOut" }} /></div>}
        <div className={ui.status}><span className={ui.pulse} />{redirecting ? "Redirecting to sign in…" : "Connecting securely…"}</div>
      </div>
      <footer className={ui.footer}><span className={ui.footerBrand}>BYTEBIN <i className={ui.footerDot} /> YOUR WORKSPACE</span><span>{redirecting ? "Sign in to continue" : "This usually takes a moment"}</span></footer>
    </motion.main>
  );
}
