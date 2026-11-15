"use client";

import { TransitionLink as Link } from "@/components/providers/PageTransition";
import ScrollProgress from "@/components/layout/ScrollProgress";
import { ArrowUpRight, Code2, LoaderCircle, LogOut, Menu, X } from "lucide-react";
import { useAppSelector } from "@/lib/store/hooks";
import { selectAuthReady, selectAuthUser } from "@/lib/store/auth-slice";
import { useSignOut } from "@/features/auth/hooks";
import { useMobileNav } from "../hooks/useMobileNav";
import { useMounted } from "../hooks/useMounted";

const links = [
  ["EXPLORE", "#features"],
  ["HOW IT WORKS", "#how-it-works"],
  ["HANDBOOK", "/docs"],
  ["AUTHOR", "/author"],
];

export default function SiteHeader() {
  const { open: menuOpen, toggle, close } = useMobileNav();
  const user = useAppSelector(selectAuthUser);
  const ready = useAppSelector(selectAuthReady);
  const { pending: signingOut, signOut } = useSignOut();
  const mounted = useMounted();
  const signedIn = Boolean(user);
  const showAuthControls = mounted && (ready || signedIn);

  return (
    <header className="sticky top-0 z-50 border-b border-[#766d57]/55 bg-[#f5edd9]/95 backdrop-blur-md">
      <div className="mx-auto grid min-h-[72px] max-w-[1900px] grid-cols-[1fr_auto_1fr] items-center gap-5 px-5 sm:px-9 lg:px-12">
        <Link href="/" aria-label="ByteBin home" className="group inline-flex w-max items-center gap-2.5 text-[#27261f] no-underline">
          <span className="grid size-9 place-items-center rounded-[12px] border-2 border-[#292820] bg-[#df8175] text-[#292820] shadow-[2px_2px_0_#292820] transition group-hover:-translate-y-0.5 group-hover:shadow-[2px_3px_0_#292820]"><Code2 size={19} strokeWidth={2} /></span>
          <span><span className="block text-[18px] font-black leading-none tracking-[-.065em]">BYTEBIN</span><span className="mt-1 hidden font-mono text-[7px] font-semibold tracking-[.16em] text-[#77715f] sm:block">A DEVELOPER WORKSPACE</span></span>
        </Link>

        <nav aria-label="Main navigation" className={`${menuOpen ? "flex" : "hidden"} absolute left-0 right-0 top-full z-40 flex-col border-b border-[#827862] bg-[#f5edd9] px-5 py-3 shadow-[0_14px_25px_rgba(45,39,27,.12)] lg:static lg:flex lg:flex-row lg:items-center lg:justify-center lg:gap-7 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none`}>
          {links.map(([label, href]) => href.startsWith("/") ? (
            <Link key={href} href={href} onClick={close} className="border-b border-[#ded4bb] py-3 font-mono text-[9px] font-bold tracking-[.12em] text-[#565243] no-underline transition hover:text-[#c1685e] last:border-0 lg:border-0 lg:py-2">{label}</Link>
          ) : (
            <a key={href} href={href} onClick={close} className="border-b border-[#ded4bb] py-3 font-mono text-[9px] font-bold tracking-[.12em] text-[#565243] no-underline transition hover:text-[#c1685e] last:border-0 lg:border-0 lg:py-2">{label}</a>
          ))}
          {showAuthControls && signedIn && <button type="button" onClick={() => { close(); void signOut(); }} className="flex items-center gap-2 border-b border-[#ded4bb] py-3 text-left font-mono text-[9px] font-bold tracking-[.12em] text-[#565243] lg:hidden"><LogOut size={13} /> {signingOut ? "SIGNING OUT" : "LOG OUT"}</button>}
          {showAuthControls && !signedIn && <Link href="/login" onClick={close} className="border-b border-[#ded4bb] py-3 font-mono text-[9px] font-bold tracking-[.12em] text-[#565243] no-underline sm:hidden">LOG IN</Link>}
        </nav>

        <div className="flex items-center justify-self-end gap-2 sm:gap-3">
          {!showAuthControls && <span role="status" aria-live="polite" className="hidden items-center gap-1.5 font-mono text-[8px] tracking-[.08em] text-[#77715f] sm:inline-flex"><LoaderCircle size={13} className="animate-spin" />SESSION</span>}
          {showAuthControls && (signedIn ? (
            <>
              <button type="button" onClick={() => void signOut()} disabled={signingOut} aria-label="Log out" title="Log out" className="hidden size-9 place-items-center rounded-full border border-[#938a73] text-[#5b5648] transition hover:bg-[#e9e1ce] disabled:opacity-60 sm:grid">{signingOut ? <LoaderCircle size={14} className="animate-spin" /> : <LogOut size={14} />}</button>
              <Link href="/dashboard" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#2c2a23] bg-[#2c2a23] px-4 text-[9px] font-bold tracking-[.08em] text-[#fbf4e2] no-underline transition hover:bg-[#4c5948]">OPEN WORKSPACE <ArrowUpRight size={13} /></Link>
            </>
          ) : (
            <>
              <Link href="/login" className="hidden min-h-10 items-center px-3 font-mono text-[9px] font-bold tracking-[.1em] text-[#555143] no-underline transition hover:text-[#c1685e] sm:inline-flex">LOG IN</Link>
              <Link href="/register" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#292820] bg-[#df8175] px-4 text-[9px] font-bold tracking-[.08em] text-[#292820] no-underline shadow-[2px_2px_0_#292820] transition hover:-translate-y-0.5 hover:bg-[#e78b7d] hover:shadow-[2px_3px_0_#292820]">START BUILDING <ArrowUpRight size={13} /></Link>
            </>
          ))}

          <button type="button" aria-label={menuOpen ? "Close navigation" : "Open navigation"} aria-expanded={menuOpen} onClick={toggle} className="grid size-10 place-items-center rounded-full border border-[#938a73] bg-[#faf3e2] text-[#37352c] transition hover:bg-[#e9e1ce] lg:hidden">{menuOpen ? <X size={17} /> : <Menu size={17} />}</button>
        </div>

      </div>
      <ScrollProgress />
    </header>
  );
}
