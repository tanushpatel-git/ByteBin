import { TransitionLink as Link } from "@/components/providers/PageTransition";

export default function LegalNotice() {
  return (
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
  );
}
