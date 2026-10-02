import { TransitionLink as Link } from "@/components/providers/PageTransition";

type AuthSwitchProps = {
  mode: "login" | "register";
};

export default function AuthSwitch({ mode }: AuthSwitchProps) {
  const isRegister = mode === "register";

  return (
    <p className="mt-[clamp(10px,1.8vh,24px)] mb-0 text-center text-[13px] text-[#77736a]">
      {isRegister ? "Already have an account?" : "New to ByteBin?"}{" "}
      <Link
        className="font-medium text-[#36342e] underline underline-offset-4 hover:text-[#111]"
        href={isRegister ? "/login" : "/register"}
      >
        {isRegister ? "Log in" : "Create an account"}
      </Link>
    </p>
  );
}
