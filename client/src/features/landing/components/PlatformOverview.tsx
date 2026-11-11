import { TransitionLink as Link } from "@/components/providers/PageTransition";
import {
  ArrowRight,
  Bot,
  Check,
  GitBranch,
  GitCommitHorizontal,
  History,
  Search,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

const FEATURES: { icon: LucideIcon; number: string; title: string; text: string; tone: string }[] = [
  {
    icon: GitBranch,
    number: "01",
    title: "Bring in your repositories",
    text: "Connect GitHub, browse the repositories you authorize, and keep your project work together in ByteBin.",
    tone: "bg-[#e4ede2] text-[#416653]",
  },
  {
    icon: Search,
    number: "02",
    title: "Ask about your code",
    text: "Index a repository and ask questions in context. ByteBin finds relevant code passages to ground the answer.",
    tone: "bg-[#f1e4d2] text-[#8b6740]",
  },
  {
    icon: Bot,
    number: "03",
    title: "Get things done with Tlux",
    text: "Ask Tlux to find a ByteBin account, create or manage library repositories, or prepare a connection request for your confirmation.",
    tone: "bg-[#e8e6f1] text-[#655d81]",
  },
  {
    icon: GitBranch,
    number: "04",
    title: "Edit code in Git Control",
    text: "Browse connected repository files, request an AI edit, review the result, then choose whether to push your changes to GitHub.",
    tone: "bg-[#e1ede6] text-[#416653]",
  },
  {
    icon: GitCommitHorizontal,
    number: "05",
    title: "Find the change that matters",
    text: "Search a repository’s commit history with a plain language question and see the commits behind the result.",
    tone: "bg-[#f3e3e0] text-[#965e51]",
  },
  {
    icon: UsersRound,
    number: "06",
    title: "Work with people",
    text: "Manage connections, send or review join requests, and choose who can view shared repository work.",
    tone: "bg-[#e2ebed] text-[#486b73]",
  },
];

const FLOW = [
  { label: "Connect", detail: "Choose a repository", icon: GitBranch },
  { label: "Understand", detail: "Ask Tlux with code context", icon: Bot },
  { label: "Continue", detail: "Save history when you choose", icon: History },
];

export default function PlatformOverview() {
  return (
    <>
      <section id="features" className="border-b border-[#e7e1d5] bg-[#f8f6ee] px-6 py-24 sm:px-10 lg:px-16 lg:py-32">
        <div className="mx-auto max-w-[1320px]">
          <div className="grid gap-8 lg:grid-cols-[.85fr_1.15fr] lg:items-end">
            <div>
              <p className="mb-5 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.2em] text-[#68806d]"><span className="size-1.5 rounded-full bg-[#66846e]" />Inside ByteBin</p>
              <h2 className="max-w-[620px] font-serif text-[clamp(40px,5vw,68px)] leading-[.98] tracking-[-.055em] text-[#252722]">One home for the work around your code.</h2>
            </div>
            <p className="mb-1 max-w-[500px] text-[15px] leading-7 text-[#737168] lg:justify-self-end">
              ByteBin brings repository browsing, AI help, commit discovery, and collaboration into one workspace, so you can move from a question to your next change without losing the thread.
            </p>
          </div>

          <div className="mt-12 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {FEATURES.map(({ icon: Icon, number, title, text, tone }) => (
              <article key={number} className="group min-h-[250px] rounded-[22px] border border-[#e9e4d9] bg-[#fffdf7] p-6 transition duration-200 hover:-translate-y-0.5 hover:border-[#d8d1c2] hover:shadow-[0_15px_35px_rgba(53,48,34,.06)] sm:p-8">
                <div className="flex items-start justify-between">
                  <span className={`grid size-11 place-items-center rounded-[15px] ${tone}`}><Icon size={20} strokeWidth={1.8} /></span>
                  <span className="font-mono text-[10px] tracking-[.12em] text-[#aaa598]">{number}</span>
                </div>
                <h3 className="mt-8 text-[18px] font-semibold tracking-[-.035em] text-[#30312b]">{title}</h3>
                <p className="mt-2 max-w-[330px] text-[13px] leading-[1.75] text-[#77746b]">{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="border-b border-[#e7e1d5] bg-[#e9eddf] px-6 py-20 sm:px-10 lg:px-16 lg:py-28">
        <div className="mx-auto grid max-w-[1320px] gap-12 lg:grid-cols-[.9fr_1.1fr] lg:items-center">
          <div>
            <p className="mb-5 text-[10px] font-semibold uppercase tracking-[.2em] text-[#66806b]">A workspace that remembers by choice</p>
            <h2 className="max-w-[560px] font-serif text-[clamp(38px,4.7vw,62px)] leading-[1] tracking-[-.055em] text-[#252722]">Pick up where your thinking left off.</h2>
            <p className="mt-5 max-w-[510px] text-[14px] leading-7 text-[#65675e]">
              Tlux can use the current conversation as context. When you choose to save a conversation, ByteBin queues it through Kafka and a background worker writes it to PostgreSQL. Leave saving off and that conversation is not sent to the history store.
            </p>
            <div className="mt-7 flex flex-wrap gap-x-5 gap-y-3 text-[11px] font-medium text-[#4d6352]">
              {["Your choice", "Background save", "Continue later"].map((item) => <span key={item} className="inline-flex items-center gap-2"><Check size={14} strokeWidth={2.2} />{item}</span>)}
            </div>
          </div>

          <div className="rounded-[26px] border border-[#d9dfd1] bg-[#fbfaf5] p-5 shadow-[0_22px_55px_rgba(54,64,45,.08)] sm:p-8">
            <div className="flex items-center justify-between border-b border-[#ebe8de] pb-5">
              <div><p className="text-[10px] font-semibold uppercase tracking-[.15em] text-[#858579]">Your flow</p><p className="mt-1 text-[16px] font-semibold tracking-[-.03em] text-[#30332c]">From repository to follow-up</p></div>
              <span className="grid size-10 place-items-center rounded-full bg-[#e4ede2] text-[#416653]"><History size={18} /></span>
            </div>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {FLOW.map(({ label, detail, icon: Icon }, index) => (
                <div key={label} className="relative min-h-[150px] rounded-[18px] border border-[#eee9df] bg-white p-4">
                  <div className="flex items-center justify-between"><span className="grid size-9 place-items-center rounded-[12px] bg-[#f0f1e9] text-[#53634c]"><Icon size={17} /></span><span className="font-mono text-[9px] text-[#aaa598]">0{index + 1}</span></div>
                  <p className="mt-6 text-[13px] font-semibold text-[#34362f]">{label}</p>
                  <p className="mt-1 text-[10px] leading-5 text-[#858277]">{detail}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-3 rounded-[15px] bg-[#f4f3ec] px-4 py-3 text-[10px] leading-5 text-[#77766b]">
              <span className="size-2 shrink-0 rounded-full bg-[#729477]" /> History is only queued when save is enabled; Kafka delivers it to the worker for PostgreSQL storage.
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#fbfaf5] px-6 py-20 sm:px-10 lg:px-16 lg:py-28">
        <div className="mx-auto flex max-w-[1320px] flex-col items-start justify-between gap-8 rounded-[30px] bg-[#242720] px-7 py-10 text-[#fbfaf5] sm:px-12 sm:py-14 lg:flex-row lg:items-end">
          <div>
            <p className="mb-5 text-[10px] font-semibold uppercase tracking-[.2em] text-[#b3c3a2]">Your next idea starts here</p>
            <h2 className="max-w-[660px] font-serif text-[clamp(40px,5vw,68px)] leading-[.98] tracking-[-.055em]">Make space for better work.</h2>
            <p className="mt-4 max-w-[510px] text-[14px] leading-7 text-[#c4c5ba]">Bring a repository, explore what it can do, and keep your project moving with ByteBin.</p>
          </div>
          <Link href="/register" className="inline-flex min-h-12 shrink-0 items-center gap-3 rounded-full bg-[#d9e6c8] px-6 text-[12px] font-semibold text-[#293028] no-underline transition hover:bg-white">
            Create your workspace <ArrowRight size={15} />
          </Link>
        </div>
      </section>
    </>
  );
}
