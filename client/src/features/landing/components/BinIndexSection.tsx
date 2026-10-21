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
    <section id="concept" className="border-x border-b border-[#d8d5cc]">
      <div className={`mx-auto ${CONTENT_WIDTH} grid grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] items-start gap-12 py-16 lm-1050:grid-cols-1 lm-760:py-12`}>
        <div>
          <p className="mb-6 flex items-center gap-2 text-[13px] font-medium tracking-[.015em] text-[#6d695f]">
            <span className="size-[7px] rounded-full bg-[#d7ff35]" />
            The concept machine
          </p>

          <h2 className="m-0 max-w-[520px] text-[clamp(28px,3.1vw,46px)] leading-[1.1] font-normal tracking-[-.055em] text-[#292822]">
            Every answer starts as five pieces of a file.
          </h2>

          <p className="mt-6 mb-0 max-w-[460px] text-[16px] leading-[1.65] text-[#6d695f]">
            ByteBin cuts your file into chunks, embeds each one, and keeps the five closest to your question. The lens reads the best of
            them. What it writes back is filed, so the next question starts from the same shelf.
          </p>

          <dl className="mt-9 grid max-w-[460px] grid-cols-2 gap-x-8 gap-y-5">
            {FACTS.map(({ label, value }) => (
              <div key={label}>
                <dt className="m-0 text-[12px] tracking-[.08em] text-[#8b877d] uppercase">{label}</dt>
                <dd className="mt-1 mb-0 text-[19px] tracking-[-.03em] text-[#292822]">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="lm-1050:mx-auto lm-1050:w-full lm-1050:max-w-[760px]">
          <BinIndexFigure />
        </div>
      </div>
    </section>
  );
}
