"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Code2, Eye, EyeOff, Mail, UserRound } from "lucide-react";

type AuthMode = "login" | "register";

const INPUT_WRAP =
  "flex min-h-[52px] items-center gap-3 border border-[#c8c4b9] bg-[#fdfcf8] px-4 text-[#77736a] transition-[border-color,box-shadow] focus-within:border-[#292822] focus-within:shadow-[0_0_0_3px_rgba(41,40,34,0.07)]";
const AUTH_INPUT =
  "h-[50px] w-full min-w-0 border-0 bg-transparent text-[15px] text-[#292822] outline-0 placeholder:text-[#9d998f]";

export default function AuthPage({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const isRegister = mode === "register";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");

    try {
      const response = await fetch(isRegister ? "/api/createMe" : "/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isRegister ? { name, email, password } : { email, password }),
      });
      const result = await response.json().catch(() => null) as { success?: boolean; message?: string } | null;

      if (!response.ok || !result?.success) {
        throw new Error(result?.message || (isRegister ? "We couldn’t create your account. Please try again." : "Email or password is incorrect."));
      }

      const requestedPath = new URLSearchParams(window.location.search).get("redirect");
      const safePath = requestedPath?.startsWith("/") && !requestedPath.startsWith("//") ? requestedPath : "/dashboard";
      router.replace(safePath);
      router.refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Something went wrong. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div
      className="relative isolate min-h-screen overflow-x-clip bg-[#fbf8ef] font-[family-name:var(--font-geist-sans),Arial,sans-serif] text-[14px] text-[#292822] [&_a]:text-inherit [&_a]:no-underline [&_button]:font-inherit [&_button]:text-inherit focus-visible:[&_a]:outline focus-visible:[&_a]:[outline:3px_solid_#9650f3] focus-visible:[&_a]:[outline-offset:4px] focus-visible:[&_button]:outline focus-visible:[&_button]:[outline:3px_solid_#9650f3] focus-visible:[&_button]:[outline-offset:4px] motion-reduce:[&_*]:!scroll-auto motion-reduce:[&_*]:![animation-duration:.01ms] motion-reduce:[&_*]:![transition-duration:.01ms]"
      id="top"
    >
      <header className="sticky top-0 z-50 border-b border-[#d8d5cc] bg-[#fbf8ef]/95 backdrop-blur-md">
        <div className="mx-auto grid min-h-[82px] w-[min(100%-48px,1370px)] grid-cols-[1fr_auto] items-center gap-4 lm-760:min-h-[68px] lm-760:w-[min(100%-32px,680px)]">
          <Link href="/" aria-label="ByteBin home" className="inline-flex w-max items-center gap-3 text-[#282722] no-underline">
            <span className="grid size-9 place-items-center border border-[#aaa69c] text-[#282722]">
              <Code2 size={21} strokeWidth={1.8} />
            </span>
            <span className="text-[22px] font-medium tracking-[-.055em]">ByteBin</span>
          </Link>

          <div className="flex items-center justify-self-end gap-3">
            <Link
              href={isRegister ? "/login" : "/register"}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 border border-[#a9a59c] px-5 text-[13px] font-medium text-[#292822] no-underline transition-colors hover:bg-[#eeeadf]"
            >
              {isRegister ? "Log in" : "Sign up free"} <ArrowRight size={15} strokeWidth={1.7} />
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section
          id="home"
          className="mx-auto w-[min(100%-48px,1370px)] lm-760:w-[min(100%-32px,680px)]"
          aria-label={isRegister ? "Create your ByteBin account" : "Log in to ByteBin"}
        >
          <motion.div
            className="grid grid-cols-[1.05fr_.95fr] items-center gap-8 border-b border-[#d8d5cc] py-16 lm-760:grid-cols-1 lm-760:py-16 lm-430:py-12"
            initial={reduceMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={reduceMotion ? { duration: 0 } : { duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          >
        <div className="max-w-[680px] py-5">
              <p className="mb-7 flex items-center gap-2 text-[13px] font-medium tracking-[.015em] text-[#6d695f] lm-430:mb-5 lm-430:text-[12px]">
                <span className="size-[7px] rounded-full bg-[#9ba98b]" />
                A calmer space to create with code
              </p>

              <h1 className="m-0 text-[clamp(54px,6.2vw,86px)] leading-[1.12] font-normal tracking-[-.065em] text-[#292822] lm-760:text-[clamp(48px,10vw,72px)] lm-430:text-[clamp(43px,12vw,58px)]">
                {isRegister ? (
                  <>
                    Build better,
                    <br />
                    starting today
                  </>
                ) : (
                  <>
                    Welcome back
                    <br />
                    to your workspace
                  </>
                )}
              </h1>

              <p className="mt-7 mb-0 max-w-[490px] text-[clamp(18px,1.8vw,23px)] leading-[1.55] tracking-[-.025em] text-[#6d695f] lm-760:mt-5 lm-760:text-[18px]">
                {isRegister
                  ? "Your ideas, your repositories, and helpful AI tools together in one workspace."
                  : "Pick up where you left off. Your projects and ideas are ready when you are."}
              </p>
            </div>

        <section className="w-full max-w-[440px] justify-self-end rounded-[17px] border border-[#e4e5e8] bg-white p-[clamp(26px,4vw,42px)] shadow-[0_18px_55px_rgba(28,31,44,0.055)] lm-800:max-w-none lm-800:justify-self-stretch lm-800:p-[25px] lm-430:p-5" aria-labelledby="auth-title">
          <div>
            <span className="text-[9px] font-[850] tracking-[.11em] text-[#7950bb]">{isRegister ? "CREATE YOUR ACCOUNT" : "GOOD TO HAVE YOU BACK"}</span>
            <h2 className="my-[10px_7px] text-[27px] font-extrabold tracking-[-.045em] text-[#12151e]" id="auth-title">{isRegister ? "Create an account" : "Log in to ByteBin"}</h2>
            <p className="mb-0 text-[11px] leading-[1.6] text-[#697284]">{isRegister ? "Start building with your developer workspace." : "Enter your details to access your workspace."}</p>
          </div>

          <form className="mt-[25px] grid gap-[15px]" onSubmit={handleSubmit}>
            {isRegister && <label className="grid gap-[7px] text-[10px] font-bold text-[#252b37]"><span>Your name</span><span className={INPUT_WRAP}><UserRound size={17} /><input className={AUTH_INPUT} autoComplete="name" name="name" placeholder="Alex Morgan" required value={name} onChange={(event) => setName(event.target.value)} /></span></label>}
            <label className="grid gap-[7px] text-[10px] font-bold text-[#252b37]"><span>Email address</span><span className={INPUT_WRAP}><Mail size={17} /><input className={AUTH_INPUT} autoComplete="email" name="email" type="email" placeholder="you@example.com" required value={email} onChange={(event) => setEmail(event.target.value)} /></span></label>
            <label className="grid gap-[7px] text-[10px] font-bold text-[#252b37]"><span>Password</span><span className={INPUT_WRAP}><Code2 size={17} /><input className={AUTH_INPUT} autoComplete={isRegister ? "new-password" : "current-password"} name="password" type={showPassword ? "text" : "password"} placeholder={isRegister ? "At least 8 characters" : "Enter your password"} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} /><button className="grid size-7 flex-none cursor-pointer place-items-center rounded-[5px] border-0 bg-transparent text-[#737d8d] hover:bg-[#f3f0fa] hover:text-[#6641a9]" type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((visible) => !visible)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label>
            {!isRegister && <div className="flex items-center justify-between gap-2.5 text-[9px] text-[#626c7b]"><a className="text-[#6640a6] no-underline" href="mailto:hello@bytebin.dev?subject=Password%20help">Forgot password?</a></div>}
            {error && <p className="my-0 rounded-[7px] border border-[#f2c9c4] bg-[#fff5f3] px-[11px] py-2.5 text-[10px] leading-[1.5] text-[#a93228]" role="alert">{error}</p>}
            <button className="mt-0.5 flex min-h-[45px] cursor-pointer items-center justify-center gap-[9px] rounded-[8px] border-0 bg-[#11141c] text-[11px] font-[750] text-white transition-[background_.18s,transform_.18s] hover:bg-[#303543] hover:-translate-y-px disabled:cursor-wait disabled:opacity-70" type="submit" disabled={pending}>{pending ? "Please wait…" : isRegister ? "Create account" : "Log in"}<ArrowRight size={16} /></button>
          </form>

          <p className="mt-5 text-center text-[10px] text-[#606979]">{isRegister ? "Already have an account?" : "New to ByteBin?"} <Link className="font-[750] text-[#7042bd] no-underline hover:text-[#7b3ce0]" href={isRegister ? "/login" : "/register"}>{isRegister ? "Log in" : "Create an account"}</Link></p>
          <p className="mt-[18px] border-t border-[#eceef0] pt-[15px] text-center text-[8px] leading-[1.6] text-[#818999]">By continuing, you agree to our <Link className="font-[750] text-[#7042bd] no-underline hover:text-[#7b3ce0]" href="/#terms">Terms</Link> and <Link className="font-[750] text-[#7042bd] no-underline hover:text-[#7b3ce0]" href="/#privacy">Privacy Policy</Link>.</p>
        </section>
          </motion.div>
        </section>
      </main>
    </div>
  );
}
