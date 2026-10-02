"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { usePathname, useRouter } from "next/navigation";
import { type ComponentProps, type ReactNode, createContext, useContext, useEffect, useRef, useState } from "react";

type TransitionPhase = "cover" | "waiting" | "reveal" | null;
type TransitionLinkProps = Omit<ComponentProps<typeof Link>, "href" | "onNavigate"> & { href: string };
type NavigationOptions = { replace?: boolean; scroll?: boolean };
type PendingNavigation = NavigationOptions & {
  destination: string;
  sourcePath: string;
  id: number;
  requested: boolean;
};

type PageTransitionContextValue = {
  navigate: (destination: string, options?: NavigationOptions) => boolean;
};

const PageTransitionContext = createContext<PageTransitionContextValue | null>(null);

const coverPath = "inset(100% 0 0 0)";
const fullPath = "inset(0 0 0 0)";
const revealPath = "inset(0 0 100% 0)";
const coverDuration = 0.95;

function destinationPath(destination: string) {
  return new URL(destination, window.location.origin).pathname;
}

export function usePageTransition() {
  const context = useContext(PageTransitionContext);
  if (!context) throw new Error("usePageTransition must be used inside PageTransition");
  return context;
}

export function TransitionLink({ href, replace, scroll, ...props }: TransitionLinkProps) {
  const { navigate } = usePageTransition();

  return (
    <Link
      {...props}
      href={href}
      replace={replace}
      scroll={scroll}
      onNavigate={(event) => {
        if (navigate(href, { replace, scroll })) event.preventDefault();
      }}
    />
  );
}

export default function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const currentPath = pathname ?? "/";
  const currentPathRef = useRef(currentPath);
  const pendingNavigation = useRef<PendingNavigation | null>(null);
  const navigationTimeout = useRef<number | null>(null);
  const nextNavigationId = useRef(0);
  const [phase, setPhase] = useState<TransitionPhase>(null);

  function clearNavigationTimeout() {
    if (navigationTimeout.current !== null) {
      window.clearTimeout(navigationTimeout.current);
      navigationTimeout.current = null;
    }
  }

  function commitNavigation(pending: PendingNavigation) {
    const options = pending.scroll === undefined ? undefined : { scroll: pending.scroll };

    if (pending.replace) router.replace(pending.destination, options);
    else router.push(pending.destination, options);
  }

  function navigate(destination: string, options: NavigationOptions = {}) {
    const destinationPathname = destinationPath(destination);
    const sourcePath = currentPathRef.current;

    if (destinationPathname === sourcePath) return false;
    if (pendingNavigation.current || phase) return true;

    const pending: PendingNavigation = {
      ...options,
      destination,
      sourcePath,
      id: nextNavigationId.current + 1,
      requested: false,
    };
    nextNavigationId.current = pending.id;
    pendingNavigation.current = pending;

    if (reduceMotion) {
      pendingNavigation.current = null;
      commitNavigation(pending);
      return true;
    }

    setPhase("cover");
    return true;
  }

  useEffect(() => {
    currentPathRef.current = currentPath;

    const pending = pendingNavigation.current;
    if (!pending || !pending.requested || pending.sourcePath === currentPath) return;

    const frame = window.requestAnimationFrame(() => {
      if (pendingNavigation.current?.id !== pending.id) return;

      clearNavigationTimeout();
      pendingNavigation.current = null;
      setPhase("reveal");
    });

    return () => window.cancelAnimationFrame(frame);
  }, [currentPath]);

  useEffect(() => clearNavigationTimeout, []);

  function handleAnimationComplete() {
    if (phase === "cover") {
      const pending = pendingNavigation.current;
      if (!pending) {
        setPhase(null);
        return;
      }

      pending.requested = true;
      commitNavigation(pending);
      setPhase("waiting");
      navigationTimeout.current = window.setTimeout(() => {
        if (pendingNavigation.current?.id !== pending.id) return;
        pendingNavigation.current = null;
        setPhase("reveal");
      }, 8000);
      return;
    }

    if (phase === "reveal") setPhase(null);
  }

  return (
    <PageTransitionContext.Provider value={{ navigate }}>
      {children}

      {phase && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-auto fixed inset-0 z-[100] overflow-hidden bg-[#fbf8ef] text-[#292822]"
          initial={{ clipPath: coverPath }}
          animate={{ clipPath: phase === "reveal" ? revealPath : fullPath }}
          transition={{ duration: phase === "cover" ? coverDuration : 0.52, ease: [0.76, 0, 0.24, 1] }}
          onAnimationComplete={handleAnimationComplete}
        >
          <div
            className="absolute inset-0 opacity-[0.16]"
            style={{
              backgroundImage:
                "radial-gradient(circle at 15% 20%, rgba(41,40,34,.2) 0 1px, transparent 1px), radial-gradient(circle at 72% 64%, rgba(41,40,34,.16) 0 1px, transparent 1px)",
              backgroundSize: "17px 19px, 23px 27px",
            }}
          />

          <svg className="absolute inset-0 h-full w-full opacity-80" viewBox="0 0 1440 900" fill="none" preserveAspectRatio="none">
            <motion.path
              d="M-60 700C160 620 160 250 430 300C680 347 607 680 850 645C1085 611 1082 215 1510 285"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 0.22 }}
              transition={{ duration: 0.85, ease: "easeInOut" }}
            />
            <motion.path
              d="M-30 730C205 650 175 280 445 326C692 368 630 704 864 671C1110 636 1108 246 1470 312"
              stroke="#9650f3"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeDasharray="9 13"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 0.58 }}
              transition={{ delay: 0.08, duration: 0.8, ease: "easeInOut" }}
            />
            <motion.path
              d="M220 184C259 150 313 153 338 191C361 228 339 273 295 286C250 298 205 267 200 224C197 207 204 194 220 184Z"
              stroke="#9ba98b"
              strokeWidth="2"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 0.78 }}
              transition={{ delay: 0.16, duration: 0.54, ease: "easeOut" }}
            />
            <motion.path
              d="M1110 694L1140 664L1170 694L1140 724L1110 694ZM1140 664V724M1110 694H1170"
              stroke="#292822"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 0.3 }}
              transition={{ delay: 0.22, duration: 0.45, ease: "easeOut" }}
            />
          </svg>

          <div className="absolute inset-0 grid place-items-center px-6">
            <div className="flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.22em] text-[#6d695f]">
              <span className="size-2 rounded-full bg-[#9ba98b]" />
              <span>ByteBin / sketching your workspace</span>
            </div>
          </div>

          <span className="absolute bottom-8 left-8 font-mono text-[11px] text-[#9d998f]">/ page-turn</span>
          <span className="absolute right-8 bottom-8 font-mono text-[11px] text-[#9d998f]">{currentPath}</span>
        </motion.div>
      )}
    </PageTransitionContext.Provider>
  );
}
