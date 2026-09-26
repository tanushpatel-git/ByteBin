"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { ArrowRight, Code2, Eye, EyeOff, GitBranch, Mail, UserRound } from "lucide-react";

type AuthMode = "login" | "register";

const INPUT_WRAP = "flex min-h-[45px] items-center gap-2.5 rounded-[8px] border border-[#dfe2e7] bg-white px-3 text-[#7e8796] transition-[border-color_.18s,box-shadow_.18s] focus-within:border-[#9b64e8] focus-within:shadow-[0_0_0_3px_rgba(151,80,243,0.12)]";
const AUTH_INPUT = "h-[42px] w-full min-w-0 border-0 bg-transparent text-[11px] text-[#151a24] outline-0 placeholder:text-[#9aa2af]";

export default function AuthPage({ mode }: { mode: AuthMode }) {
  const router = useRouter();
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
    <main className="flex min-h-screen flex-col bg-[#fffefa] px-[max(28px,calc((100vw-1240px)/2))] font-[family-name:var(--font-geist-sans),Arial,sans-serif] text-[#11141c] lm-800:px-[22px] lm-430:px-4">
      <header className="flex min-h-[76px] items-center justify-between border-b border-[#e8e8e8] lm-800:min-h-[64px]">
        <Link className="inline-flex items-center gap-[9px] text-[16px] font-[850] tracking-[-.05em] text-[#11141c] no-underline" href="/" aria-label="ByteBin home"><span className="grid size-[29px] place-items-center rounded-[8px] bg-[#11141c] text-white"><Code2 size={19} /></span>ByteBin</Link>
        <Link className="inline-flex items-center gap-[7px] text-[11px] font-[650] text-[#535d6e] no-underline hover:text-[#7b3ce0] lm-430:text-[10px]" href="/">Back to website <ArrowRight size={14} /></Link>
      </header>

      <div className="grid flex-1 grid-cols-[minmax(0,1.12fr)_minmax(360px,.88fr)] items-center gap-[clamp(40px,8vw,112px)] py-[34px] lm-800:mx-auto grid-cols-1 gap-4 py-[25px] lm-800:max-w-[520px]">
        <section className="min-w-0" aria-label="About ByteBin">
          <span className="inline-flex items-center gap-2 rounded-[99px] bg-[#e4ffac] px-3 py-[7px] text-[9px] font-[850] tracking-[.06em] text-[#202918]"><span className="size-[7px] rounded-full bg-[#5d9b23]" /> YOUR CODE. YOUR FLOW.</span>
          <h1 className="my-[18px_12px] text-[clamp(40px,5.3vw,68px)] leading-[.99] font-[850] tracking-[-.065em] text-[#11141c] lm-800:text-[clamp(38px,9vw,54px)]">{isRegister ? <>Build better,<br />starting today.</> : <>Welcome back<br />to your workspace.</>}</h1>
          <p className="mb-0 max-w-[440px] text-[14px] leading-[1.7] text-[#50596a] lm-800:text-[12px]">{isRegister ? "Bring your repositories, AI tools, and developer community together in one place." : "Pick up where you left off. Your projects and ideas are ready when you are."}</p>
          <div className="relative mt-2.5 h-[clamp(250px,31vw,385px)] w-[min(100%,610px)] lm-800:mt-0 lm-800:h-[clamp(190px,52vw,290px)]"><Image className="object-contain" src="/assets/main-image.png" alt="Developer using ByteBin’s AI coding workspace" fill priority sizes="(max-width: 800px) 90vw, 52vw" /></div>
          <div className="flex flex-wrap gap-5 text-[10px] font-[650] text-[#434b5a] lm-800:hidden"><span className="inline-flex items-center gap-[7px]"><GitBranch className="text-[#7c4bd6]" size={15} /> GitHub connected</span><span className="inline-flex items-center gap-[7px]"><Code2 className="text-[#7c4bd6]" size={15} /> AI-ready workspace</span></div>
        </section>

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
      </div>
      <footer className="flex min-h-[48px] items-center justify-between gap-3 border-t border-[#e8e8e8] text-[9px] text-[#838b98]"><span>© 2026 ByteBin</span><span>Build smarter. Code together.</span></footer>
    </main>
  );
}
