import { Compass } from "lucide-react";

const styles = {
  page: "mx-auto max-w-[1060px] px-0 pb-8 pt-2 text-[#252721] max-[600px]:pt-1",
  heading:
    "mb-5 [&>p]:mb-[5px] [&>p]:text-[10px] [&>p]:font-semibold [&>p]:tracking-[.55px] [&>p]:text-[#77796f] [&>h1]:text-[clamp(27px,3vw,36px)] [&>h1]:font-medium [&>h1]:leading-[1.15] [&>h1]:tracking-[-1.3px] [&>span]:mt-[7px] [&>span]:block [&>span]:text-xs [&>span]:text-[#74776d]",
  empty:
    "mt-6 rounded-[10px] border border-dashed border-[#deded1] bg-white/25 px-5 py-10 text-center [&>span]:mx-auto [&>span]:mb-3 [&>span]:grid [&>span]:size-11 [&>span]:place-items-center [&>span]:rounded-full [&>span]:bg-[#efeee3] [&>span]:text-[#55584f] [&>strong]:block [&>strong]:text-sm [&>strong]:font-semibold [&>strong]:text-[#3a3c35] [&>p]:mx-auto [&>p]:mt-2 [&>p]:max-w-[360px] [&>p]:text-xs [&>p]:leading-[1.6] [&>p]:text-[#77796f]",
};

export function SeekingControlPanel() {
  return (
    <section className={styles.page}>
      <header className={styles.heading}>
        <p>YOUR WORKSPACE</p>
        <h1>Seeking Control</h1>
        <span>A new place for the tools you want to build next.</span>
      </header>

      <div className={styles.empty}>
        <span aria-hidden="true">
          <Compass size={20} strokeWidth={1.7} />
        </span>
        <strong>Nothing here yet</strong>
        <p>Tell me what this section should do and I’ll build it into this space.</p>
      </div>
    </section>
  );
}
