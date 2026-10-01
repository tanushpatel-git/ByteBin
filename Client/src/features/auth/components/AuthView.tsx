"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Mail, UserRound } from "lucide-react";
import { Alert, Divider, TextField } from "@/components/ui";
import { AuthPageShell, CONTENT_WIDTH } from "@/components/layout/AuthPageShell";
import { useAuthForm } from "../hooks/useAuthForm";
import { useSocialAuth } from "../hooks/useSocialAuth";
import { AuthMode } from "../types";
import PasswordField from "./PasswordField";
import RolePicker from "./RolePicker";
import SocialAuthButtons from "./SocialAuthButtons";

type AuthViewProps = {
  mode: AuthMode;
  oauthError?: string;
};

const PAGE_ERRORS: Record<string, string> = {
  cancelled: "Sign-in was cancelled. Nothing was changed.",
  state_mismatch: "That sign-in request expired or looked tampered with. Please try again.",
  not_configured: "That sign-in method isn’t set up on this environment yet.",
  server_error: "We couldn’t complete the sign-in. Please try again.",
};

function resolveRedirect() {
  const requestedPath = new URLSearchParams(window.location.search).get("redirect");
  return requestedPath?.startsWith("/") && !requestedPath.startsWith("//") ? requestedPath : "/dashboard";
}

export default function AuthView({ mode, oauthError }: AuthViewProps) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const { isRegister, values, errors, formError, pending, setValue, handleBlur, submit } = useAuthForm(mode);
  const social = useSocialAuth(mode, values.role);
  const pageError = oauthError ? PAGE_ERRORS[oauthError] ?? PAGE_ERRORS.server_error : "";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const result = await submit();
    if (!result.success) return;

    router.replace(resolveRedirect());
    router.refresh();
  }

  async function handleSocialSelect(provider: "google" | "github") {
    const result = await social.signIn(provider);
    if (!result.success) return;

    router.replace(resolveRedirect());
    router.refresh();
  }

  return (
    <AuthPageShell ctaHref={isRegister ? "/login" : "/register"} ctaLabel={isRegister ? "Log in" : "Sign up free"}>
      <section id="home" className={CONTENT_WIDTH} aria-label={isRegister ? "Create your ByteBin account" : "Log in to ByteBin"}>
      <motion.div
        className="grid grid-cols-[1.05fr_.95fr] items-center gap-8 border-b border-[#d8d5cc] py-[clamp(16px,4vh,56px)] lm-760:grid-cols-1 lm-430:gap-5"
        initial={reduceMotion ? false : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={reduceMotion ? { duration: 0 } : { duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="max-w-[680px]">
          <p className="mb-[clamp(10px,2.2vh,28px)] flex items-center gap-2 text-[13px] font-medium tracking-[.015em] text-[#6d695f] lm-430:text-[12px] lm-760:hidden">
            <span className="size-[7px] rounded-full bg-[#9ba98b]" />
            A calmer space to create with code
          </p>

          <h1 className="m-0 text-[clamp(38px,min(6.2vw,8.4vh),86px)] leading-[1.12] font-normal tracking-[-.065em] text-[#292822] lm-760:text-[clamp(32px,8vw,46px)] lm-760:tracking-[-.055em] lm-430:text-[clamp(30px,min(12vw,7vh),58px)]">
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

          <p className="mt-[clamp(10px,2.2vh,28px)] mb-0 max-w-[490px] text-[clamp(15px,min(1.8vw,2.4vh),23px)] leading-[1.55] tracking-[-.025em] text-[#6d695f] lm-760:hidden">
            {isRegister
              ? "Your ideas, your repositories, and helpful AI tools together in one workspace."
              : "Pick up where you left off. Your projects and ideas are ready when you are."}
          </p>
        </div>

        <section
          className="w-full justify-self-end border border-[#d8d5cc] bg-[#fdfcf8] px-[clamp(20px,2.6vw,36px)] py-[clamp(16px,2.6vh,36px)] lm-760:max-w-[520px] lm-760:justify-self-start"
          aria-labelledby="auth-title"
        >
          <h2 id="auth-title" className="m-0 text-[clamp(22px,2.6vw,34px)] font-normal tracking-[-.05em] text-[#292822]">
            {isRegister ? "Create an account" : "Log in to ByteBin"}
          </h2>
          <p className="mt-[clamp(6px,1vh,12px)] mb-0 text-[13px] leading-[1.55] text-[#77736a] [@media(max-height:640px)]:hidden">
            {isRegister ? "Start building with your developer workspace." : "Enter your details to access your workspace."}
          </p>

          <form className="mt-[clamp(12px,2.2vh,28px)] grid gap-[clamp(10px,1.6vh,20px)]" noValidate onSubmit={handleSubmit}>
            {isRegister && (
              <TextField
                id="name"
                name="name"
                label="Your name"
                value={values.name}
                placeholder="Alex Morgan"
                autoComplete="name"
                icon={<UserRound size={18} strokeWidth={1.6} />}
                error={errors.name}
                onChange={(value) => setValue("name", value)}
                onBlur={() => handleBlur("name")}
              />
            )}

            <TextField
              id="email"
              name="email"
              label="Email address"
              value={values.email}
              placeholder="you@example.com"
              autoComplete="email"
              inputMode="email"
              icon={<Mail size={18} strokeWidth={1.6} />}
              error={errors.email}
              onChange={(value) => setValue("email", value)}
              onBlur={() => handleBlur("email")}
            />

            <PasswordField
              value={values.password}
              autoComplete={isRegister ? "new-password" : "current-password"}
              placeholder={isRegister ? "At least 8 characters" : "Enter your password"}
              error={errors.password}
              onChange={(value) => setValue("password", value)}
              onBlur={() => handleBlur("password")}
            />

            {isRegister && (
              <RolePicker value={values.role} error={errors.role} onChange={(role) => setValue("role", role)} />
            )}

            {!isRegister && (
              <div className="flex items-center justify-between gap-2.5 text-[13px] text-[#77736a]">
                <a
                  className="text-[#36342e] underline underline-offset-4 hover:text-[#111]"
                  href="mailto:hello@bytebin.dev?subject=Password%20help"
                >
                  Forgot password?
                </a>
              </div>
            )}

            {pageError && <Alert>{pageError}</Alert>}
            {formError && <Alert>{formError}</Alert>}
            {social.error && <Alert>{social.error}</Alert>}

            <button
              type="submit"
              disabled={pending}
              className="mt-1 flex min-h-[clamp(48px,6.4vh,58px)] cursor-pointer items-center justify-center gap-3 border border-[#8f8a80] bg-transparent px-6 text-[15px] font-medium text-[#36342e] transition-[background-color,border-color] hover:border-[#292822] hover:bg-[#f1eee4] disabled:cursor-wait disabled:opacity-70"
            >
              {pending ? "Please wait…" : isRegister ? "Create account" : "Log in"} <ArrowRight size={17} strokeWidth={1.7} />
            </button>
          </form>

          <div className="mt-[clamp(10px,1.8vh,24px)]">
            <Divider label="or continue with" />
            <SocialAuthButtons pending={social.pending} onSelect={handleSocialSelect} />
          </div>

          <p className="mt-[clamp(10px,1.8vh,24px)] mb-0 text-center text-[13px] text-[#77736a]">
            {isRegister ? "Already have an account?" : "New to ByteBin?"}{" "}
            <Link
              className="font-medium text-[#36342e] underline underline-offset-4 hover:text-[#111]"
              href={isRegister ? "/login" : "/register"}
            >
              {isRegister ? "Log in" : "Create an account"}
            </Link>
          </p>

          <p className="mt-[clamp(10px,1.8vh,24px)] mb-0 border-t border-[#d8d5cc] pt-[clamp(8px,1.4vh,20px)] text-center text-[12px] leading-[1.6] text-[#8d8a80] [@media(max-height:700px)]:hidden">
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
    </AuthPageShell>
  );
}