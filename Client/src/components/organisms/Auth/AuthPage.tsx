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
      const result = (await response.json().catch(() => null)) as { success?: boolean; message?: string } | null;

      if (!response.ok || !result?.success) {
        throw new Error(
          result?.message || (isRegister ? "We couldn’t create your account. Please try again." : "Email or password is incorrect."),
        );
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

            <section className="w-full justify-self-end border border-[#d8d5cc] bg-[#fdfcf8] px-9 py-9 lm-1050:px-7 lm-760:max-w-[520px] lm-760:justify-self-start lm-760:px-7 lm-430:px-5 lm-430:py-7">
              <h2 id="auth-title" className="m-0 text-[clamp(26px,2.6vw,34px)] font-normal tracking-[-.05em] text-[#292822]">
                {isRegister ? "Create an account" : "Log in to ByteBin"}
              </h2>
              <p className="mt-3 mb-0 text-[15px] leading-[1.65] text-[#77736a]">
                {isRegister ? "Start building with your developer workspace." : "Enter your details to access your workspace."}
              </p>

              <form className="mt-7 grid gap-5" onSubmit={handleSubmit}>
                {isRegister && (
                  <label className="grid gap-2 text-[13px] font-medium text-[#55534d]">
                    <span>Your name</span>
                    <span className={INPUT_WRAP}>
                      <UserRound size={18} strokeWidth={1.6} />
                      <input className={AUTH_INPUT} autoComplete="name" name="name" placeholder="Alex Morgan" required value={name} onChange={(event) => setName(event.target.value)} />
                    </span>
                  </label>
                )}
                <label className="grid gap-2 text-[13px] font-medium text-[#55534d]">
                  <span>Email address</span>
                  <span className={INPUT_WRAP}>
                    <Mail size={18} strokeWidth={1.6} />
                    <input className={AUTH_INPUT} autoComplete="email" name="email" type="email" placeholder="you@example.com" required value={email} onChange={(event) => setEmail(event.target.value)} />
                  </span>
                </label>
                <label className="grid gap-2 text-[13px] font-medium text-[#55534d]">
                  <span>Password</span>
                  <span className={INPUT_WRAP}>
                    <Code2 size={18} strokeWidth={1.6} />
                    <input
                      className={AUTH_INPUT}
                      autoComplete={isRegister ? "new-password" : "current-password"}
                      name="password"
                      type={showPassword ? "text" : "password"}
                      placeholder={isRegister ? "At least 8 characters" : "Enter your password"}
                      minLength={8}
                      required
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                    />
                    <button
                      className="grid size-8 flex-none cursor-pointer place-items-center border-0 bg-transparent text-[#77736a] hover:text-[#292822]"
                      type="button"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      onClick={() => setShowPassword((visible) => !visible)}
                    >
                      {showPassword ? <EyeOff size={18} strokeWidth={1.6} /> : <Eye size={18} strokeWidth={1.6} />}
                    </button>
                  </span>
                </label>

                {!isRegister && (
                  <div className="flex items-center justify-between gap-2.5 text-[13px] text-[#77736a]">
                    <a className="text-[#36342e] underline underline-offset-4 hover:text-[#111]" href="mailto:hello@bytebin.dev?subject=Password%20help">
                      Forgot password?
                    </a>
                  </div>
                )}

                {error && (
                  <p className="my-0 border border-[#d99b91] bg-[#fdf0ee] px-4 py-3 text-[13px] leading-[1.6] text-[#8f2d22]" role="alert">
                    {error}
                  </p>
                )}

                <button
                  className="mt-1 flex min-h-[58px] cursor-pointer items-center justify-center gap-3 border border-[#8f8a80] bg-transparent px-6 text-[15px] font-medium text-[#36342e] transition-[background-color,border-color] hover:border-[#292822] hover:bg-[#f1eee4] disabled:cursor-wait disabled:opacity-70"
                  type="submit"
                  disabled={pending}
                >
                  {pending ? "Please wait…" : isRegister ? "Create account" : "Log in"} <ArrowRight size={17} strokeWidth={1.7} />
                </button>
              </form>

              <p className="mt-6 mb-0 text-center text-[13px] text-[#77736a]">
                {isRegister ? "Already have an account?" : "New to ByteBin?"}{" "}
                <Link className="font-medium text-[#36342e] underline underline-offset-4 hover:text-[#111]" href={isRegister ? "/login" : "/register"}>
                  {isRegister ? "Log in" : "Create an account"}
                </Link>
              </p>

              <p className="mt-6 mb-0 border-t border-[#d8d5cc] pt-5 text-center text-[12px] leading-[1.6] text-[#8d8a80]">
                By continuing, you agree to our{" "}
                <Link className="text-[#36342e] underline underline-offset-4 hover:text-[#111]" href="/#terms">
                  Terms
                </Link>{" "}
                and{" "}
                <Link className="text-[#36342e] underline underline-offset-4 hover:text-[#111]" href="/#privacy">
                  Privacy Policy
                </Link>
                .
              </p>
            </section>
          </motion.div>

          </section>
      </main>
    </div>
  );
}
