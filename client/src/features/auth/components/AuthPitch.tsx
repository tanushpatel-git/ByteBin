type AuthPitchProps = {
  mode: "login" | "register";
};

export default function AuthPitch({ mode }: AuthPitchProps) {
  const isRegister = mode === "register";

  return (
    <div className="max-w-[680px]">
      <p className="mb-[clamp(10px,2.2vh,28px)] flex items-center gap-2 text-[13px] font-medium tracking-[.015em] text-[#6d695f] lm-430:text-[12px] lm-760:hidden">
        <span className="size-[7px] rounded-full bg-[#9ba98b]" />A calmer space to create with code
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
  );
}
