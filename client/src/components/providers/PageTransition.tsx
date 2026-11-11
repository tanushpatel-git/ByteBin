"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import {
  navigateRegistered,
  navigateUnregistered,
  selectNavigate,
  untransitionedNavigate,
  type NavigationOptions,
} from "@/lib/store/page-transition-slice";

type TransitionPhase = "cover" | "waiting" | "reveal" | null;
type TransitionStyle = "default" | "dashboard";

type TransitionLinkProps = Omit<
  ComponentProps<typeof Link>,
  "href" | "onNavigate"
> & {
  href: string;
};

type PendingNavigation = NavigationOptions & {
  destination: string;
  sourcePath: string;
  id: number;
  requested: boolean;
};

const coverPath = "inset(100% 0 0 0)";
const fullPath = "inset(0 0 0 0)";
const revealPath = "inset(0 0 100% 0)";

const coverDuration = 0.95;
const dashboardTransitionColors = [
  { surface: "#315c4d", ink: "#fffdf7" },
  { surface: "#d8e8dc", ink: "#253d32" },
  { surface: "#d1e3e6", ink: "#263c40" },
  { surface: "#f0ddc6", ink: "#493b2c" },
  { surface: "#efe6c1", ink: "#443d28" },
];

function dashboardTitle(pathname: string) {
  if (pathname === "/dashboard") return "Overview";
  if (pathname.startsWith("/dashboard/library")) return "Your Library";
  if (pathname === "/dashboard/git") return "Git Control";
  if (pathname.startsWith("/dashboard/git/") && pathname.includes("/diff")) return "Code Changes";
  if (pathname.startsWith("/dashboard/git/")) return "Repository Workspace";
  if (pathname === "/dashboard/commits") return "Commit Finder";
  if (pathname.startsWith("/dashboard/assistant")) return "AI Assistant";
  if (pathname.startsWith("/dashboard/seeking-control")) return "Connections";
  if (pathname.startsWith("/dashboard/notifications")) return "Activity";
  if (pathname.startsWith("/dashboard/settings")) return "Settings";
  return "Workspace";
}

function destinationPath(destination: string) {
  return new URL(destination, window.location.origin).pathname;
}

export function usePageTransition() {
  const navigate = useAppSelector(selectNavigate);

  return { navigate: navigate ?? untransitionedNavigate };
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

export default function PageTransition({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const dispatch = useAppDispatch();

  const currentPath = pathname ?? "/";

  const currentPathRef = useRef(currentPath);
  const pendingNavigation =
    useRef<PendingNavigation | null>(null);

  const navigationTimeout = useRef<number | null>(null);
  const nextNavigationId = useRef(0);

  const [phase, setPhase] =
    useState<TransitionPhase>(null);
  const [transitionStyle, setTransitionStyle] = useState<TransitionStyle>("default");
  const [transitionColor, setTransitionColor] = useState(dashboardTransitionColors[0].surface);
  const [transitionInk, setTransitionInk] = useState(dashboardTransitionColors[0].ink);
  const [transitionTitle, setTransitionTitle] = useState("Overview");
  const lastDashboardColor = useRef(-1);

  function clearNavigationTimeout() {
    if (navigationTimeout.current !== null) {
      window.clearTimeout(navigationTimeout.current);
      navigationTimeout.current = null;
    }
  }

  function commitNavigation(
    pending: PendingNavigation
  ) {
    const options =
      pending.scroll === undefined
        ? undefined
        : {
            scroll: pending.scroll,
          };

    if (pending.replace) {
      router.replace(pending.destination, options);
    } else {
      router.push(pending.destination, options);
    }
  }

  function navigate(
    destination: string,
    options: NavigationOptions = {}
  ) {
    const destinationPathname =
      destinationPath(destination);

    const sourcePath = currentPathRef.current;

    if (destinationPathname === sourcePath) {
      const target = new URL(destination, window.location.href);
      if (target.href === window.location.href) return true;

      // A query/hash-only change is still a meaningful navigation, but it does not change the
      // pathname that signals the transition overlay to reveal. Navigate directly in that case.
      const navigationOptions = options.scroll === undefined ? undefined : { scroll: options.scroll };
      if (options.replace) router.replace(destination, navigationOptions);
      else router.push(destination, navigationOptions);
      return true;
    }

    if (pendingNavigation.current || phase) {
      return true;
    }

    const pending: PendingNavigation = {
      ...options,
      destination,
      sourcePath,
      id: nextNavigationId.current + 1,
      requested: false,
    };

    nextNavigationId.current = pending.id;
    pendingNavigation.current = pending;

    const isDashboardNavigation = sourcePath.startsWith("/dashboard") && destinationPathname.startsWith("/dashboard");
    setTransitionStyle(isDashboardNavigation ? "dashboard" : "default");
    if (isDashboardNavigation) {
      let colorIndex = Math.floor(Math.random() * dashboardTransitionColors.length);
      if (dashboardTransitionColors.length > 1 && colorIndex === lastDashboardColor.current) {
        colorIndex = (colorIndex + 1 + Math.floor(Math.random() * (dashboardTransitionColors.length - 1))) % dashboardTransitionColors.length;
      }
      lastDashboardColor.current = colorIndex;
      setTransitionColor(dashboardTransitionColors[colorIndex].surface);
      setTransitionInk(dashboardTransitionColors[colorIndex].ink);
      setTransitionTitle(dashboardTitle(destinationPathname));
    }

    if (reduceMotion) {
      pendingNavigation.current = null;
      commitNavigation(pending);
      return true;
    }

    setPhase("cover");

    return true;
  }

  // `navigate` closes over refs and the animation phase, so a new closure is built every render.
  // The ref lets the store hold one stable callback that always reaches the current machine.
  const navigateRef = useRef(navigate);

  useEffect(() => {
    navigateRef.current = navigate;
  });

  // Dashboard panels use a mix of Next Link and TransitionLink. Intercept same-dashboard links
  // once here so every dashboard route gets the same wipe without changing public-page routing.
  useEffect(() => {
    function handleDashboardLink(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest<HTMLAnchorElement>("a[href]");
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;

      const destination = new URL(anchor.href, window.location.href);
      if (destination.origin !== window.location.origin) return;
      if (destination.href === window.location.href) {
        event.preventDefault();
        return;
      }

      if (!currentPathRef.current.startsWith("/dashboard") || !destination.pathname.startsWith("/dashboard")) return;
      if (destination.pathname === currentPathRef.current) return;

      event.preventDefault();
      navigateRef.current(`${destination.pathname}${destination.search}${destination.hash}`);
    }

    document.addEventListener("click", handleDashboardLink, true);
    return () => document.removeEventListener("click", handleDashboardLink, true);
  }, []);

  useEffect(() => {
    dispatch(
      navigateRegistered((destination, options) =>
        navigateRef.current(destination, options),
      ),
    );

    return () => {
      dispatch(navigateUnregistered());
    };
  }, [dispatch]);

  useEffect(() => {
    currentPathRef.current = currentPath;

    const pending = pendingNavigation.current;

    if (
      !pending ||
      !pending.requested ||
      pending.sourcePath === currentPath
    ) {
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      if (
        pendingNavigation.current?.id !==
        pending.id
      ) {
        return;
      }

      clearNavigationTimeout();

      pendingNavigation.current = null;
      setPhase("reveal");
    });

    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [currentPath]);

  useEffect(() => {
    return clearNavigationTimeout;
  }, []);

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

      navigationTimeout.current =
        window.setTimeout(() => {
          if (
            pendingNavigation.current?.id !==
            pending.id
          ) {
            return;
          }

          pendingNavigation.current = null;
          setPhase("reveal");
        }, 8000);

      return;
    }

    if (phase === "reveal") {
      setPhase(null);
    }
  }

  return (
    <>
      {children}

      {phase && transitionStyle === "dashboard" ? (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none fixed bottom-0 left-[236px] right-0 top-0 z-[15] overflow-hidden max-[850px]:bottom-[76px] max-[850px]:left-0"
          style={{ backgroundColor: transitionColor }}
          initial={{ x: "-100%" }}
          animate={{ x: phase === "reveal" ? "100%" : "0%" }}
          transition={{
            duration: phase === "cover" ? 0.62 : 0.68,
            ease: [0.76, 0, 0.24, 1],
          }}
          onAnimationComplete={handleAnimationComplete}
        >
          <div className="absolute inset-0 bg-[linear-gradient(112deg,transparent_0%,rgba(255,255,255,.1)_48%,transparent_49%)]" />
          <div className="absolute inset-y-0 right-[8vw] w-px bg-white/25" />
          <div className="absolute inset-y-0 right-[8.4vw] w-px bg-black/5" />
          <div className="absolute inset-0 grid place-items-center px-5 text-center" style={{ color: transitionInk }}>
            <span>
              <span className="block text-[10px] font-semibold uppercase tracking-[.24em] opacity-65">ByteBin workspace</span>
              <span className="mt-2 block font-serif text-[36px] italic leading-none tracking-[-.8px] sm:text-[48px]">{transitionTitle}</span>
            </span>
          </div>
        </motion.div>
      ) : phase ? (
        <motion.div
          aria-hidden="true"
          className="
            pointer-events-auto
            fixed
            inset-0
            z-[100]
            overflow-hidden
            bg-[#fbf8ef]
            text-[#292822]
          "
          initial={{
            clipPath: coverPath,
          }}
          animate={{
            clipPath:
              phase === "reveal"
                ? revealPath
                : fullPath,
          }}
          transition={{
            duration:
              phase === "cover"
                ? coverDuration
                : 0.58,
            ease: [0.76, 0, 0.24, 1],
          }}
          onAnimationComplete={
            handleAnimationComplete
          }
        >
          {/* =====================================================
              BACKGROUND
          ====================================================== */}

          <motion.div
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{
              duration: 0.7,
            }}
          >
            {/* Fine paper grid */}

            <div
              className="
                absolute
                inset-0
                opacity-[0.38]
              "
              style={{
                backgroundImage: `
                  linear-gradient(
                    rgba(41,40,34,0.055) 1px,
                    transparent 1px
                  ),
                  linear-gradient(
                    90deg,
                    rgba(41,40,34,0.055) 1px,
                    transparent 1px
                  )
                `,
                backgroundSize: "52px 52px",
              }}
            />

            {/* Small paper grain */}

            <div
              className="
                absolute
                inset-0
                opacity-[0.18]
              "
              style={{
                backgroundImage: `
                  radial-gradient(
                    circle at 20% 30%,
                    rgba(41,40,34,0.18) 0 1px,
                    transparent 1px
                  ),
                  radial-gradient(
                    circle at 70% 65%,
                    rgba(41,40,34,0.14) 0 1px,
                    transparent 1px
                  )
                `,
                backgroundSize:
                  "19px 21px, 27px 29px",
              }}
            />
          </motion.div>

          {/* =====================================================
              SOFT OLIVE LIGHT
          ====================================================== */}

          <motion.div
            className="
              absolute
              left-1/2
              top-1/2
              h-[520px]
              w-[520px]
              -translate-x-1/2
              -translate-y-1/2
              rounded-full
              bg-[#9ba98b]
              opacity-[0.08]
              blur-[120px]
            "
            initial={{
              scale: 0.7,
              opacity: 0,
            }}
            animate={{
              scale: 1,
              opacity: 0.08,
            }}
            transition={{
              duration: 1.2,
              ease: "easeOut",
            }}
          />

          {/* =====================================================
              SVG ARTWORK
          ====================================================== */}

          <svg
            className="
              pointer-events-none
              absolute
              inset-0
              h-full
              w-full
            "
            viewBox="0 0 1600 1000"
            fill="none"
            preserveAspectRatio="none"
          >
            {/* Main flowing line */}

            <motion.path
              d="
                M -100 730
                C 120 650
                  160 310
                  410 350
                C 630 385
                  610 710
                  850 675
                C 1090 640
                  1070 260
                  1340 310
                C 1480 335
                  1540 280
                  1700 235
              "
              stroke="#292822"
              strokeWidth="2"
              strokeLinecap="round"
              initial={{
                pathLength: 0,
                opacity: 0,
              }}
              animate={{
                pathLength: 1,
                opacity: 0.18,
              }}
              transition={{
                duration: 1.1,
                ease: "easeInOut",
              }}
            />

            {/* Olive accent path */}

            <motion.path
              d="
                M -90 760
                C 140 675
                  185 345
                  425 382
                C 650 420
                  635 745
                  870 705
                C 1100 665
                  1095 300
                  1365 345
                C 1500 368
                  1560 315
                  1700 270
              "
              stroke="#9ba98b"
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray="7 13"
              initial={{
                pathLength: 0,
                opacity: 0,
              }}
              animate={{
                pathLength: 1,
                opacity: 0.65,
              }}
              transition={{
                delay: 0.08,
                duration: 1,
                ease: "easeInOut",
              }}
            />

            {/* Left code bracket */}

            <motion.path
              d="
                M 185 445
                L 145 480
                L 185 515

                M 220 425
                L 190 535

                M 235 445
                L 275 480
                L 235 515
              "
              stroke="#292822"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{
                pathLength: 0,
                opacity: 0,
              }}
              animate={{
                pathLength: 1,
                opacity: 0.28,
              }}
              transition={{
                delay: 0.28,
                duration: 0.55,
              }}
            />

            {/* Top geometric shape */}

            <motion.path
              d="
                M 260 165
                C 295 135
                  340 140
                  365 172
                C 390 205
                  380 250
                  340 267
                C 295 285
                  250 258
                  242 215
                C 239 195
                  245 180
                  260 165
                Z
              "
              stroke="#9ba98b"
              strokeWidth="2"
              strokeLinecap="round"
              initial={{
                pathLength: 0,
                opacity: 0,
              }}
              animate={{
                pathLength: 1,
                opacity: 0.75,
              }}
              transition={{
                delay: 0.25,
                duration: 0.65,
              }}
            />

            {/* Right diamond */}

            <motion.path
              d="
                M 1300 740
                L 1340 700
                L 1380 740
                L 1340 780
                Z

                M 1340 700
                V 780

                M 1300 740
                H 1380
              "
              stroke="#292822"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{
                pathLength: 0,
                opacity: 0,
              }}
              animate={{
                pathLength: 1,
                opacity: 0.25,
              }}
              transition={{
                delay: 0.35,
                duration: 0.5,
              }}
            />

            {/* Terminal window */}

            <motion.g
              initial={{
                opacity: 0,
                y: 12,
              }}
              animate={{
                opacity: 1,
                y: 0,
              }}
              transition={{
                delay: 0.35,
                duration: 0.5,
              }}
            >
              <rect
                x="1220"
                y="145"
                width="205"
                height="105"
                rx="7"
                stroke="#292822"
                strokeWidth="1"
                opacity="0.18"
              />

              <circle
                cx="1245"
                cy="170"
                r="3"
                fill="#9ba98b"
              />

              <circle
                cx="1258"
                cy="170"
                r="3"
                fill="#292822"
                opacity="0.2"
              />

              <circle
                cx="1271"
                cy="170"
                r="3"
                fill="#292822"
                opacity="0.2"
              />

              <path
                d="
                  M 1245 205
                  L 1265 220
                  L 1245 235

                  M 1280 238
                  H 1340
                "
                stroke="#292822"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.38"
              />
            </motion.g>

            {/* Nodes */}

            {[
              [410, 350],
              [850, 675],
              [1340, 310],
              [340, 267],
              [1340, 740],
            ].map(([cx, cy], index) => (
              <motion.g key={`${cx}-${cy}`}>
                <motion.circle
                  cx={cx}
                  cy={cy}
                  r="4"
                  fill="#9ba98b"
                  initial={{
                    scale: 0,
                    opacity: 0,
                  }}
                  animate={{
                    scale: 1,
                    opacity: 0.9,
                  }}
                  transition={{
                    delay:
                      0.45 + index * 0.08,
                    duration: 0.3,
                  }}
                />

                <motion.circle
                  cx={cx}
                  cy={cy}
                  r="13"
                  stroke="#9ba98b"
                  strokeWidth="1"
                  initial={{
                    scale: 0,
                    opacity: 0,
                  }}
                  animate={{
                    scale: [0, 1.2, 1],
                    opacity: [0, 0.2, 0],
                  }}
                  transition={{
                    delay:
                      0.5 + index * 0.08,
                    duration: 1.5,
                    repeat: Infinity,
                    repeatDelay: 1.3,
                  }}
                />
              </motion.g>
            ))}
          </svg>

          {/* =====================================================
              BRAND
          ====================================================== */}

          <motion.div
            className="
              absolute
              left-8
              top-8
              flex
              items-center
              gap-3
              md:left-12
              md:top-10
            "
            initial={{
              opacity: 0,
              y: -12,
            }}
            animate={{
              opacity: 1,
              y: 0,
            }}
            transition={{
              delay: 0.25,
              duration: 0.5,
            }}
          >
            <div
              className="
                flex
                h-9
                w-9
                items-center
                justify-center
                rounded-full
                border
                border-[#292822]/10
                bg-[#fbf8ef]/70
                backdrop-blur-sm
              "
            >
              <span className="font-mono text-xs font-bold">
                B
              </span>
            </div>

            <div>
              <p
                className="
                  text-[10px]
                  font-semibold
                  uppercase
                  tracking-[0.28em]
                  text-[#292822]
                "
              >
                ByteBin
              </p>

              <p
                className="
                  font-mono
                  text-[9px]
                  text-[#292822]/35
                "
              >
                system / transition
              </p>
            </div>
          </motion.div>

          {/* =====================================================
              TOP RIGHT CODE
          ====================================================== */}

          <motion.div
            className="
              absolute
              right-8
              top-8
              font-mono
              text-xs
              text-[#292822]/25
              md:right-12
              md:top-10
            "
            initial={{
              opacity: 0,
            }}
            animate={{
              opacity: 1,
            }}
            transition={{
              delay: 0.4,
            }}
          >
            {"</>"}
          </motion.div>

          {/* =====================================================
              MAIN HERO
          ====================================================== */}

          <div
            className="
              absolute
              inset-0
              flex
              items-center
              justify-center
              px-6
            "
          >
            <div className="w-full max-w-[1300px]">
              {/* Eyebrow */}

              <motion.div
                className="
                  mb-7
                  flex
                  items-center
                  justify-center
                  gap-3
                  md:mb-9
                "
                initial={{
                  opacity: 0,
                  y: 16,
                }}
                animate={{
                  opacity: 1,
                  y: 0,
                }}
                transition={{
                  delay: 0.28,
                  duration: 0.5,
                }}
              >
                <span className="h-px w-8 bg-[#292822]/20" />

                <span
                  className="
                    font-mono
                    text-[10px]
                    uppercase
                    tracking-[0.28em]
                    text-[#292822]/45
                  "
                >
                  sketching your workspace
                </span>

                <span className="h-px w-8 bg-[#292822]/20" />
              </motion.div>

              {/* BIG WORDMARK */}

              <div className="overflow-hidden">
                <motion.h1
                  className="
                    select-none
                    text-center
                    text-[20vw]
                    font-black
                    leading-[0.72]
                    tracking-[-0.085em]
                    text-[#292822]
                    sm:text-[18vw]
                    md:text-[15vw]
                    lg:text-[13.5rem]
                  "
                  initial={{
                    y: "110%",
                    opacity: 0,
                  }}
                  animate={{
                    y: "0%",
                    opacity: 1,
                  }}
                  transition={{
                    delay: 0.12,
                    duration: 0.9,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                >
                  ByteBin
                </motion.h1>
              </div>

              {/* Underline */}

              <motion.div
                className="
                  mx-auto
                  mt-8
                  h-px
                  w-32
                  overflow-hidden
                  bg-[#292822]/10
                  md:mt-10
                "
                initial={{
                  scaleX: 0,
                }}
                animate={{
                  scaleX: 1,
                }}
                transition={{
                  delay: 0.7,
                  duration: 0.65,
                  ease: "easeOut",
                }}
              >
                <motion.div
                  className="
                    h-full
                    w-full
                    origin-left
                    bg-[#9ba98b]
                  "
                  initial={{
                    scaleX: 0,
                  }}
                  animate={{
                    scaleX: 1,
                  }}
                  transition={{
                    delay: 0.8,
                    duration: 0.65,
                  }}
                />
              </motion.div>

              {/* Tagline */}

              <motion.div
                className="
                  mt-7
                  flex
                  items-center
                  justify-center
                  gap-3
                  md:mt-8
                "
                initial={{
                  opacity: 0,
                  y: 12,
                }}
                animate={{
                  opacity: 1,
                  y: 0,
                }}
                transition={{
                  delay: 0.72,
                  duration: 0.5,
                }}
              >
                <span
                  className="
                    text-sm
                    font-medium
                    tracking-wide
                    text-[#292822]/45
                    md:text-base
                  "
                >
                  Build
                </span>

                <span className="h-1 w-1 rounded-full bg-[#9ba98b]" />

                <span
                  className="
                    text-sm
                    font-medium
                    tracking-wide
                    text-[#292822]/45
                    md:text-base
                  "
                >
                  Ship
                </span>

                <span className="h-1 w-1 rounded-full bg-[#9ba98b]" />

                <span
                  className="
                    text-sm
                    font-medium
                    tracking-wide
                    text-[#292822]/45
                    md:text-base
                  "
                >
                  Repeat
                </span>
              </motion.div>
            </div>
          </div>

          {/* =====================================================
              BOTTOM LEFT
          ====================================================== */}

          <motion.div
            className="
              absolute
              bottom-8
              left-8
              flex
              items-center
              gap-3
              md:bottom-10
              md:left-12
            "
            initial={{
              opacity: 0,
            }}
            animate={{
              opacity: 1,
            }}
            transition={{
              delay: 0.5,
              duration: 0.4,
            }}
          >
            <div className="flex gap-1">
              {[0, 1, 2, 3].map((item) => (
                <motion.span
                  key={item}
                  className="
                    h-1
                    w-1
                    rounded-full
                    bg-[#9ba98b]
                  "
                  animate={{
                    opacity: [0.25, 1, 0.25],
                    scale: [1, 1.4, 1],
                  }}
                  transition={{
                    duration: 0.9,
                    repeat: Infinity,
                    delay: item * 0.12,
                  }}
                />
              ))}
            </div>

            <span
              className="
                font-mono
                text-[10px]
                uppercase
                tracking-[0.18em]
                text-[#292822]/35
              "
            >
              preparing workspace
            </span>
          </motion.div>

          {/* =====================================================
              BOTTOM RIGHT
          ====================================================== */}

          <motion.div
            className="
              absolute
              bottom-8
              right-8
              hidden
              text-right
              md:bottom-10
              md:right-12
              md:block
            "
            initial={{
              opacity: 0,
              x: 12,
            }}
            animate={{
              opacity: 1,
              x: 0,
            }}
            transition={{
              delay: 0.5,
              duration: 0.4,
            }}
          >
            <span
              className="
                block
                font-mono
                text-[9px]
                uppercase
                tracking-[0.2em]
                text-[#292822]/25
              "
            >
              page
            </span>

            <span
              className="
                mt-1
                block
                max-w-[240px]
                truncate
                font-mono
                text-[11px]
                text-[#292822]/45
              "
            >
              {currentPath}
            </span>
          </motion.div>

          {/* =====================================================
              DECORATIVE CORNERS
          ====================================================== */}

          <div
            className="
              absolute
              bottom-0
              left-0
              h-20
              w-20
              border-b
              border-l
              border-[#292822]/10
            "
          />

          <div
            className="
              absolute
              right-0
              top-0
              h-20
              w-20
              border-r
              border-t
              border-[#292822]/10
            "
          />
        </motion.div>
      ) : null}
    </>
  );
}
