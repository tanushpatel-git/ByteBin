import { CONTENT_WIDTH } from "@/components/layout/AuthPageShell";
import BinIndexFigure from "../figures/bin-index/figure";

const FACTS = [
  { label: "chunk size", value: "1,200 characters" },
  { label: "overlap", value: "200 characters" },
  { label: "default context", value: "up to 5 passages" },
  { label: "embedding size", value: "768 dimensions" },
];

export default function BinIndexSection() {
  return (
    <section id="library" className="border-b border-[#d6cbb3] bg-[#f1e7d1]">
      <div className={`mx-auto ${CONTENT_WIDTH} grid grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] items-start gap-12 py-16 lm-1050:grid-cols-1 lm-760:py-12`}>
        <div>
          <p className="mb-6 flex items-center gap-3 text-[10px] font-bold tracking-[.16em] text-[#bf675c] uppercase">
            <span className="size-2 rounded-full bg-[#d7796e] shadow-[0_0_0_4px_rgba(215,121,110,.14)]" />
            Chapter 01 / Code in context
          </p>

          <h2 className="m-0 max-w-[520px] font-serif text-[clamp(36px,4vw,58px)] leading-[1.02] font-normal tracking-[-.05em] text-[#25241e]">
            Every answer starts as five pieces of a file.
          </h2>

          <p className="mt-6 mb-0 max-w-[460px] text-[14px] leading-[1.8] text-[#6d685a]">
            ByteBin splits text files into overlapping chunks and creates embeddings for retrieval. When you ask about your repository, it ranks those passages by similarity and sends the most relevant context to the model. Conversation history can be saved separately when you choose.
          </p>

          <dl className="mt-9 grid max-w-[460px] grid-cols-2 gap-px overflow-hidden rounded-[14px] border border-[#d6cbb3] bg-[#d6cbb3]">
            {FACTS.map(({ label, value }) => (
              <div key={label} className="bg-[#faf4e4] px-4 py-4">
                <dt className="m-0 font-mono text-[8px] font-bold tracking-[.12em] text-[#9a9079] uppercase">{label}</dt>
                <dd className="mt-2 mb-0 text-[15px] font-semibold tracking-[-.03em] text-[#37352c]">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="rounded-[8px] border border-[#a2977d] bg-[#f8f1df] p-5 shadow-[8px_8px_0_#d7cbae] [background-image:linear-gradient(rgba(59,55,43,.045)_1px,transparent_1px),linear-gradient(90deg,rgba(59,55,43,.045)_1px,transparent_1px)] [background-size:24px_24px] lm-1050:mx-auto lm-1050:w-full lm-1050:max-w-[760px] lm-760:p-3">
          <BinIndexFigure />
        </div>
      </div>
    </section>
  );
}
