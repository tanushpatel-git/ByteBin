"use client";

import { Code2, ArrowRight } from "lucide-react";

const links = [
  ["Log in", "/login"],
  ["Sign up", "/register"],
];

export default function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-[#dedfd9] bg-[#fdfcf8]">
      <div
        className="
          mx-auto
          grid
          h-[78px]
          w-[calc(100%-48px)]
          max-w-[1380px]
          grid-cols-[1fr_auto_1fr]
          items-center
          gap-6
        "
      >
        {/* ================= LOGO ================= */}
        <a
          href="#home"
          className="
            group
            flex
            shrink-0
            items-center
            justify-self-start
            gap-3
          "
        >
          <span
            className="
              relative
              grid
              size-[38px]
              place-items-center
              rounded-[8px]
              bg-[#11141c]
              text-white
              shadow-[3px_3px_0_#c6f36c]
              transition-transform
              duration-200
              group-hover:-translate-y-[2px]
            "
          >
            <Code2 size={21} strokeWidth={2.5} />

            <span
              className="
                absolute
                -right-1
                -top-1
                size-[7px]
                rounded-full
                bg-[#c6f36c]
              "
            />
          </span>

          <div className="leading-none">
            <div
              className="
                text-[21px]
                font-black
                tracking-[-0.055em]
                text-[#11141c]
              "
            >
              Byte<span className="text-[#6976ff]">Bin</span>
            </div>

            <div
              className="
                mt-[5px]
                text-[7px]
                font-bold
                uppercase
                tracking-[0.15em]
                text-[#777a74]
              "
            >
              Build • Learn • Automate
            </div>
          </div>
        </a>

        {/* ================= NAVIGATION ================= */}
        <nav className="hidden items-center justify-self-center gap-1 lm-1050:flex">
          {links.map(([label, href]) => (
            <a
              key={href}
              href={href}
              className="
                group
                relative
                flex
                h-[44px]
                items-center
                px-4
                text-[11px]
                font-extrabold
                uppercase
                tracking-[0.035em]
                text-[#292d36]
                transition-colors
                duration-200
                hover:text-[#6976ff]
              "
            >
              {label}

              {/* Hover underline */}
              <span
                className="
                  absolute
                  bottom-[3px]
                  left-4
                  right-4
                  h-[2px]
                  origin-left
                  scale-x-0
                  bg-[#c6f36c]
                  transition-transform
                  duration-200
                  group-hover:scale-x-100
                "
              />
            </a>
          ))}
        </nav>

        {/* ================= GET STARTED ================= */}
        <a
          href="/register"
          className="
            group
            inline-flex
            h-[44px]
            shrink-0
            items-center
            justify-center
            justify-self-end
            gap-2
            rounded-[3px]
            bg-[#11141c]
            px-6
            text-[11px]
            font-black
            uppercase
            tracking-[0.04em]
            text-white
            shadow-[4px_4px_0_#c6f36c]
            transition-all
            duration-200
            hover:-translate-y-[2px]
            hover:shadow-[5px_5px_0_#c6f36c]
          "
        >
          Get started

          <ArrowRight
            size={15}
            className="
              transition-transform
              duration-200
              group-hover:translate-x-1
            "
          />
        </a>
      </div>
    </header>
  );
}