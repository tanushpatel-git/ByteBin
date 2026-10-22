import { Code2, GitBranch, Sparkles } from "lucide-react";

const HIGHLIGHTS = [
  { icon: Code2, title: "AI code workspace", description: "Understand, improve, and build with AI beside you." },
  { icon: GitBranch, title: "GitHub connected", description: "Bring your repositories into one focused workspace." },
  { icon: Sparkles, title: "Ideas into action", description: "Move from a first thought to a finished feature." },
];

export default function HighlightsGrid() {
  return (
    <div
      id="workspace"
      className="premium-feature-grid grid grid-cols-3 border-x border-b border-[#bdbdb8] bg-[#f7f7f4] lm-760:grid-cols-1 lm-760:border-x-0"
    >
      {HIGHLIGHTS.map(({ icon: Icon, title, description }, index) => (
        <article
          key={title}
          id={index === 0 ? "ai-tools" : undefined}
          className={`premium-feature-cell min-h-[230px] px-9 pt-8 pb-8 transition-colors hover:bg-white lm-1050:px-7 lm-760:min-h-0 lm-760:px-5 lm-760:py-7 ${index > 0 ? "border-l border-[#bdbdb8] lm-760:border-t lm-760:border-l-0" : ""}`}
        >
          <span className={`mb-8 grid size-[54px] place-items-center border border-[#bdbdb8] ${index === 0 ? "bg-[#171717] text-[#d7ff35]" : "bg-white text-[#222222]"}`}>
            <Icon size={24} strokeWidth={1.7} aria-hidden="true" />
          </span>
          <p className="mb-2 text-[10px] tracking-[.16em] text-[#858585] uppercase">0{index + 1} / ByteBin</p>
          <h2 className="m-0 text-[clamp(21px,2vw,28px)] font-medium tracking-[-.04em] text-[#171717]">{title}</h2>
          <p className="mt-3 mb-0 max-w-[330px] text-[15px] leading-[1.65] text-[#686868]">{description}</p>
        </article>
      ))}
    </div>
  );
}
