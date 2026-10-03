"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { usePathname, useRouter } from "next/navigation";
import {
  type ComponentProps,
  type ReactNode,
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

type TransitionPhase = "cover" | "waiting" | "reveal" | null;

type TransitionLinkProps = Omit<
  ComponentProps<typeof Link>,
  "href" | "onNavigate"
> & {
  href: string;
};

type NavigationOptions = {
  replace?: boolean;
  scroll?: boolean;
};

type PendingNavigation = NavigationOptions & {
  destination: string;
  sourcePath: string;
  id: number;
  requested: boolean;
};

type PageTransitionContextValue = {
  navigate: (
    destination: string,
    options?: NavigationOptions
  ) => boolean;
};

const PageTransitionContext =
  createContext<PageTransitionContextValue | null>(null);

const coverPath = "inset(100% 0 0 0)";
const fullPath = "inset(0 0 0 0)";
const revealPath = "inset(0 0 100% 0)";

const coverDuration = 0.95;

function destinationPath(destination: string) {
  return new URL(destination, window.location.origin).pathname;
}

export function usePageTransition() {
  const context = useContext(PageTransitionContext);

  if (!context) {
    throw new Error(
      "usePageTransition must be used inside PageTransition"
    );
  }

  return context;
}

export function TransitionLink({
  href,
  replace,
  scroll,
  ...props
}: TransitionLinkProps) {
  const { navigate } = usePageTransition();

  return (
    <Link
      {...props}
      href={href}
      replace={replace}
      scroll={scroll}
      onNavigate={(event) => {
        if (navigate(href, { replace, scroll })) {
          event.preventDefault();
        }
      }}
    />
  );
}
