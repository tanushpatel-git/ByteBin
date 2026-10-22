import { CONTENT_WIDTH } from "@/components/layout/AuthPageShell";
import BinIndexFigure from "../figures/bin-index/figure";

const FACTS = [
  { label: "chunks per file", value: "18 × 1,200 chars" },
  { label: "kept by the retriever", value: "top 5" },
  { label: "best cosine score", value: "0.87" },
  { label: "embedding size", value: "768-d" },
];

export default function BinIndexSection() {
  return (
    <section id="concept" className="premium-concept-section border-x border-b border-[#bdbdb8] bg-[#f1f1ed]">
      <div className={`mx-auto ${CONTENT_WIDTH} grid grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] items-start gap-12 py-16 lm-1050:grid-cols-1 lm-760:py-12`}>
        <div>
          <p className="mb-6 flex items-center gap-3 text-[11px] font-medium tracking-[.14em] text-[#686868] uppercase">
            <span className="size-2 rounded-full bg-[#27c5b5] shadow-[0_0_0_4px_rgba(39,197,181,.13)]" />
            The concept machine
          </p>

          <h2 className="premium-section-display m-0 max-w-[520px] text-[clamp(36px,4vw,58px)] leading-[1.02] font-normal tracking-[-.05em] text-[#171717]">
            Every answer starts as five pieces of a file.
          </h2>

          <p className="mt-6 mb-0 max-w-[460px] text-[15px] leading-[1.75] text-[#686868]">
            ByteBin cuts your file into chunks, embeds each one, and keeps the five closest to your question. The lens reads the best of
            them. What it writes back is filed, so the next question starts from the same shelf.
          </p>

          <dl className="premium-facts mt-9 grid max-w-[460px] grid-cols-2 gap-px border border-[#bdbdb8] bg-[#bdbdb8]">
            {FACTS.map(({ label, value }) => (
              <div key={label} className="bg-[#f7f7f4] px-4 py-4">
                <dt className="m-0 text-[10px] tracking-[.12em] text-[#858585] uppercase">{label}</dt>
                <dd className="mt-2 mb-0 text-[17px] tracking-[-.03em] text-[#171717]">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="premium-figure-panel lm-1050:mx-auto lm-1050:w-full lm-1050:max-w-[760px]">
          <BinIndexFigure />
        </div>
      </div>
    </section>
  );
}
