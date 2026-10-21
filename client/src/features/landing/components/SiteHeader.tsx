"use client";

import { motion, useTransform } from "framer-motion";
import { TransitionLink as Link } from "@/components/providers/PageTransition";
import ScrollProgress from "@/components/layout/ScrollProgress";
import { ArrowRight, Code2, LoaderCircle, LogOut, Menu, X } from "lucide-react";
import { useAppSelector } from "@/lib/store/hooks";
import { selectAuthReady, selectAuthUser } from "@/lib/store/auth-slice";
import { useSignOut } from "@/features/auth/hooks";
import { useMobileNav } from "../hooks/useMobileNav";
import { useMounted } from "../hooks/useMounted";
import { useReelEntrance } from "./ReelEntrance";

const links = [
  ["Home", "#home"],
  ["Workspace", "#workspace"],
  ["AI tools", "#ai-tools"],
];

export default function Header() {
  const { open: menuOpen, toggle, close } = useMobileNav();
  const user = useAppSelector(selectAuthUser);
  const ready = useAppSelector(selectAuthReady);
  const { pending: signingOut, signOut } = useSignOut();
  const { entrance, phase } = useReelEntrance();

  // The header fades up while the wall is still opening. It only takes clicks
  // once the entrance is over, so nothing invisible can be pressed.
  const headerOpacity = useTransform(entrance, [0.62, 1], [0, 1]);

  const signedIn = Boolean(user);
  const mounted = useMounted();

  // The store begins unready on the server and during hydration. Once bootstrap finishes, this
  // reflects the session the server validated through /api/auth/refresh. The mounted gate keeps
  // the hydration render identical to the prerendered markup even when bootstrap wins the race.
  const showAuthControls = mounted && (ready || Boolean(user));

  return (
    <motion.header
      style={{ opacity: headerOpacity, pointerEvents: phase === "live" ? "auto" : "none" }}
      className="sticky top-0 z-50 border-b border-[#d8d5cc] bg-[#fbf8ef]/95 backdrop-blur-md"
    >
      <div className="relative mx-auto grid min-h-[82px] w-[min(100%-48px,1370px)] grid-cols-[1fr_auto_1fr] items-center gap-8 lm-760:min-h-[68px] lm-760:w-[min(100%-32px,680px)] lm-760:grid-cols-[1fr_auto] lm-760:gap-4">
        <Link href="/" aria-label="ByteBin home" className="inline-flex w-max items-center gap-3 text-[#282722] no-underline">
          <span className="grid size-9 place-items-center border border-[#aaa69c] text-[#282722]">
            <Code2 size={21} strokeWidth={1.8} />
          </span>
          <span data-reel-wordmark="" className="text-[22px] font-medium tracking-[-.055em]">
            ByteBin
          </span>
        </Link>

        <nav
          aria-label="Main navigation"
          className={`flex items-center justify-self-center gap-8 lm-760:absolute lm-760:top-full lm-760:right-0 lm-760:left-0 lm-760:z-10 lm-760:items-stretch lm-760:justify-start lm-760:gap-1 lm-760:border-b lm-760:border-[#d8d5cc] lm-760:bg-[#fbf8ef] lm-760:px-5 lm-760:py-4 lm-760:shadow-[0_12px_22px_rgba(30,28,21,.08)] ${menuOpen ? "lm-760:flex lm-760:flex-col" : "lm-760:hidden"}`}
        >
          {links.map(([label, href]) => (
            <a
              key={href}
              href={href}
              onClick={close}
              className="py-2 text-[14px] text-[#55534d] no-underline transition-colors hover:text-[#111]"
            >
              {label}
            </a>
          ))}

          {/* Held back until the session bootstrap settles, otherwise a returning user sees the
              guest CTAs flash before the store reports who they are. */}
          {!showAuthControls && (
            <span role="status" aria-live="polite" className="hidden items-center gap-2 py-2 text-[13px] text-[#77736a] lm-760:flex">
              <LoaderCircle size={15} className="animate-spin" />
              Checking session…
            </span>
          )}
          {showAuthControls &&
            (signedIn ? (
              <button
                type="button"
                onClick={() => void signOut()}
                disabled={signingOut}
                className="hidden cursor-pointer items-center gap-2 py-2 text-[14px] text-[#292822] transition-colors hover:text-[#111] disabled:cursor-wait disabled:opacity-70 lm-760:flex"
              >
                <LogOut size={15} strokeWidth={1.7} />
                {signingOut ? "Logging out…" : "Log out"}
              </button>
            ) : (
              <>
                <Link href="/login" onClick={close} className="hidden py-2 text-[14px] text-[#55534d] no-underline transition-colors hover:text-[#111] lm-760:block">
                  Log in
                </Link>
                <Link href="/register" onClick={close} className="hidden py-2 text-[14px] text-[#292822] no-underline lm-760:block">
                  Sign up free <ArrowRight className="ml-1 inline" size={15} />
                </Link>
              </>
            ))}
        </nav>

        <div className="flex items-center justify-self-end gap-3">
          {!showAuthControls && (
            <span role="status" aria-live="polite" className="inline-flex min-h-[48px] items-center gap-2 px-3 text-[13px] text-[#77736a] lm-760:hidden">
              <LoaderCircle size={16} className="animate-spin" />
              Checking session…
            </span>
          )}
          {showAuthControls &&
            (signedIn ? (
              <button
                type="button"
                onClick={() => void signOut()}
                disabled={signingOut}
                className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 border border-[#a9a59c] px-5 text-[13px] font-medium text-[#292822] transition-colors hover:bg-[#eeeadf] disabled:cursor-wait disabled:opacity-70 lm-760:hidden"
              >
                <LogOut size={15} strokeWidth={1.7} />
                {signingOut ? "Logging out…" : "Log out"}
              </button>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 border border-transparent px-5 text-[13px] font-medium text-[#292822] no-underline transition-colors hover:bg-[#eeeadf] lm-760:hidden"
                >
                  Log in
                </Link>
                <Link
                  href="/register"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 border border-[#a9a59c] px-5 text-[13px] font-medium text-[#292822] no-underline transition-colors hover:bg-[#eeeadf] lm-760:hidden"
                >
                  Sign up free <ArrowRight size={15} strokeWidth={1.7} />
                </Link>
              </>
            ))}

          <button
            type="button"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={menuOpen}
            onClick={toggle}
            className="hidden size-11 place-items-center border border-[#a9a59c] bg-transparent text-[#292822] lm-760:grid"
          >
            {menuOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
      </div>

      <ScrollProgress />
    </motion.header>
  );
}
