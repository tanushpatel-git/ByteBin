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
      className="grid grid-cols-3 border-x border-b border-[#d8d5cc] lm-760:grid-cols-1 lm-760:border-x-0"
    >
      {HIGHLIGHTS.map(({ icon: Icon, title, description }, index) => (
        <article
          key={title}
          id={index === 0 ? "ai-tools" : undefined}
          className={`min-h-[215px] px-10 pt-9 pb-8 lm-1050:px-7 lm-760:min-h-0 lm-760:px-2 lm-760:py-7 ${index > 0 ? "border-l border-[#d8d5cc] lm-760:border-t lm-760:border-l-0" : ""}`}
        >
          <Icon size={28} strokeWidth={1.45} className="mb-6 text-[#55534d]" aria-hidden="true" />
          <h2 className="m-0 text-[clamp(21px,2vw,28px)] font-normal tracking-[-.04em] text-[#292822]">{title}</h2>
          <p className="mt-3 mb-0 max-w-[330px] text-[15px] leading-[1.65] text-[#77736a]">{description}</p>
        </article>
      ))}
    </div>
  );
}
