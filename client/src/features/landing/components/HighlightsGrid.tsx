import { BookOpen, Bot, History } from "lucide-react";

const HIGHLIGHTS = [
  { icon: BookOpen, title: "Your repository workspace", description: "Connect GitHub, browse code, and keep project repositories organized." },
  { icon: Bot, title: "Tlux, ready to help", description: "Find ByteBin accounts, manage library repositories, and handle connection requests." },
  { icon: History, title: "History on your terms", description: "Choose when to save conversations and continue them later." },
];

export default function HighlightsGrid() {
  return (
    <div
      id="workspace"
      className="grid grid-cols-3 border-b border-[#d6cbb3] bg-[#f7efdc] lm-760:grid-cols-1"
    >
      {HIGHLIGHTS.map(({ icon: Icon, title, description }, index) => (
        <article
          key={title}
          id={index === 1 ? "ai-tools" : undefined}
          className={`relative min-h-[218px] px-7 pt-7 pb-8 transition-colors hover:bg-[#fbf5e7] lm-1050:px-6 lm-760:min-h-0 lm-760:px-5 lm-760:py-6 ${index > 0 ? "border-l border-[#d6cbb3] lm-760:border-t lm-760:border-l-0" : ""}`}
        >
          <span className={`mb-7 grid size-[48px] place-items-center rounded-[15px] border border-[#3b392f] ${index === 0 ? "rotate-[-5deg] bg-[#df8175] text-[#292820]" : index === 1 ? "rotate-[4deg] bg-[#6f899e] text-[#fff5df]" : "bg-[#e4d59b] text-[#3c382a]"}`}>
            <Icon size={24} strokeWidth={1.7} aria-hidden="true" />
          </span>
          <p className="mb-2 font-mono text-[8px] font-bold tracking-[.16em] text-[#a19882] uppercase">0{index + 1} / ByteBin</p>
          <h2 className="m-0 text-[clamp(19px,2vw,26px)] font-semibold tracking-[-.04em] text-[#292820]">{title}</h2>
          <p className="mt-3 mb-0 max-w-[330px] text-[13px] leading-[1.7] text-[#716b5d]">{description}</p>
        </article>
      ))}
    </div>
  );
}
