import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, BriefcaseBusiness, Code2, ExternalLink, Mail, MapPin, Phone, Sparkles } from "lucide-react";
import { pageMetadata, SITE_URL } from "@/lib/seo";

const profileLinks = [
  { label: "Developer portfolio", href: "https://portfolio-v2-kappa-rosy.vercel.app/" },
  { label: "GitHub", href: "https://github.com/tanushpatel-git" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/tanush-patel-52b0823b4" },
  { label: "Design portfolio", href: "https://tanushportfolioo.netlify.app/" },
];

export const metadata: Metadata = pageMetadata({
  title: "Tanush Patel — Full-Stack Developer, Designer & ByteBin Creator",
  description:
    "Meet Tanush Patel, a freelance full-stack developer, designer, and data science enthusiast from Bhopal, India. Explore his projects, coding work, and ByteBin.",
  path: "/author",
});

const cardClass = "rounded-[22px] border border-[#d2c7ac] bg-[#fbf8ef] p-7 sm:p-9";
const linkClass =
  "inline-flex items-center gap-2 rounded-full border border-[#c8bea7] bg-[#fbf8ef] px-4 py-2.5 text-sm font-semibold text-[#514c3e] no-underline transition hover:-translate-y-0.5 hover:bg-white";

function ExternalLinkItem({ label, href }: { label: string; href: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={linkClass}>
      {label} <ExternalLink size={14} />
    </a>
  );
}

export default function AuthorPage() {
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": `${SITE_URL}/author#tanush-patel`,
        name: "Tanush Patel",
        url: `${SITE_URL}/author`,
        jobTitle: "Freelance Full-Stack Developer and Designer",
        description:
          "Tanush Patel is a freelance full-stack developer, designer, and data science enthusiast from Bhopal, Madhya Pradesh, India, and the creator of ByteBin.",
        homeLocation: { "@type": "Place", name: "Bhopal, Madhya Pradesh, India" },
        email: "tanush000patel@gmail.com",
        telephone: "+91 9729348173",
        knowsAbout: ["full-stack development", "web design", "data science", "generative AI", "MLOps", "competitive programming"],
        sameAs: profileLinks.map(({ href }) => href),
        creator: { "@id": `${SITE_URL}/#bytebin` },
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${SITE_URL}/#bytebin`,
        name: "ByteBin",
        url: SITE_URL,
        applicationCategory: "DeveloperApplication",
        operatingSystem: "Web",
        description:
          "ByteBin is a web-based developer workspace for organizing code projects, connecting GitHub repositories, exploring code and commits with AI, and collaborating with other developers. Tlux is ByteBin’s task-oriented assistant.",
        creator: { "@id": `${SITE_URL}/author#tanush-patel` },
      },
    ],
  };

  return (
    <main className="min-h-screen bg-[#f5edd9] px-5 py-8 text-[#292820] sm:px-9 sm:py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <div className="mx-auto max-w-5xl">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-[#625d4e] no-underline transition hover:text-[#c1685e]">
          <ArrowLeft size={16} /> Back to ByteBin
        </Link>

        <section className="mt-10 overflow-hidden rounded-[28px] border border-[#d2c7ac] bg-[#fbf8ef] shadow-[8px_8px_0_#292820] sm:mt-14">
          <div className="grid gap-10 p-7 sm:p-12 lg:grid-cols-[1.2fr_.8fr] lg:items-center lg:gap-14">
            <div>
              <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#d2c7ac] bg-[#f5edd9] px-3 py-1.5 font-mono text-[10px] font-bold tracking-[.14em] text-[#6e765e]">
                <Code2 size={13} /> DEVELOPER · DESIGNER · BUILDER
              </p>
              <h1 className="max-w-2xl text-5xl font-semibold leading-[1.02] tracking-[-.065em] sm:text-7xl">
                Tanush Patel<span className="text-[#d77768]">.</span>
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-8 text-[#625d4e] sm:text-xl">
                I’m a freelance full-stack developer, designer, and data science enthusiast from Bhopal, Madhya Pradesh. I build web
                products, explore AI tooling, and created ByteBin to give developers a connected place to work with their code.
              </p>
              <p className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-[#77715f]">
                <MapPin size={15} /> Bhopal, Madhya Pradesh, India
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href="https://portfolio-v2-kappa-rosy.vercel.app/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-[#292820] bg-[#df8175] px-5 py-3 text-sm font-semibold text-[#292820] no-underline shadow-[2px_2px_0_#292820] transition hover:-translate-y-0.5"
                >
                  View my portfolio <ArrowUpRight size={15} />
                </a>
                <Link
                  href="/docs"
                  className="inline-flex items-center gap-2 rounded-full border border-[#c8bea7] px-5 py-3 text-sm font-semibold text-[#514c3e] no-underline transition hover:bg-[#f1ead9]"
                >
                  ByteBin handbook
                </Link>
              </div>
            </div>

            <div className="flex min-h-[440px] flex-col items-center rounded-[22px] border-2 border-[#292820] bg-[#dfe5d5] p-6 shadow-[4px_4px_0_#292820] sm:min-h-[520px] sm:p-8">
              <div className="self-start font-mono text-xs font-semibold tracking-[.12em] text-[#63715b]">A BUILDER’S WORKSPACE</div>
              <Image
                src="/tanush.webp"
                alt="Portrait of Tanush Patel"
                width={1800}
                height={1802}
                priority
                unoptimized
                className="mt-1 h-[500px] w-70% max-w-full object-cover sm:h-[440px]"
              />
            </div>
          </div>
        </section>

        <section className="mt-14 grid gap-5 md:grid-cols-2">
          <article className={cardClass}>
            <div className="mb-5 grid size-10 place-items-center rounded-[13px] bg-[#e7ebdf] text-[#526b53]">
              <Code2 size={20} />
            </div>
            <h2 className="text-2xl font-semibold tracking-[-.04em]">About me</h2>
            <p className="mt-4 leading-7 text-[#625d4e]">
              I work independently on web design, modern frontend interfaces, and AI-powered web products. Alongside client and product
              work, I’m actively learning more about Generative AI and MLOps.
            </p>
            <p className="mt-3 leading-7 text-[#625d4e]">
              I enjoy turning ideas into useful software, from polished user experiences to the backend systems and data workflows behind
              them.
            </p>
          </article>
          <article className={cardClass}>
            <div className="mb-5 grid size-10 place-items-center rounded-[13px] bg-[#f7e5df] text-[#bd6e60]">
              <BriefcaseBusiness size={20} />
            </div>
            <h2 className="text-2xl font-semibold tracking-[-.04em]">Experience & learning</h2>
            <div className="mt-5 space-y-5 text-sm leading-6 text-[#625d4e]">
              <div>
                <h3 className="font-semibold text-[#39372e]">Full-Stack Developer Intern · EmergX</h3>
                <p>Remote · April–June 2026</p>
                <p className="mt-1">
                  Built a LinkedIn job-discovery AI agent, extended an eight-step candidate screening workflow, and developed a sortable
                  applicant review portal for HR teams.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#39372e]">Full-Stack Developer Internship · Bleep Education LLP</h3>
                <p>Completed January 2026</p>
              </div>
              <div>
                <h3 className="font-semibold text-[#39372e]">Full Stack + DSA in Java · Coding Thinker</h3>
                <p>Certification completed February 2025</p>
              </div>
            </div>
          </article>
        </section>

        <section className="mt-5 rounded-[22px] border border-[#d2c7ac] bg-[#fbf8ef] p-7 sm:p-9">
          <p className="font-mono text-[10px] font-bold tracking-[.17em] text-[#71806a]">SELECTED PROJECTS</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-.05em]">Things I’ve been building</h2>
          <div className="mt-7 grid gap-4 sm:grid-cols-2">
            {[
              [
                "ByteBin",
                "An in-development developer workspace and GitHub alternative, built to help developers organize projects, work with repositories, explore code with AI, and collaborate.",
              ],
              [
                "TLux AI & TLux Library",
                "An AI embedding pipeline for adding custom chatbots with live page navigation, alongside a Python library for comparing multiple AI models.",
              ],
              [
                "Codeera",
                "A LeetCode-style competitive coding platform with real-time video calls and live chat for collaborative problem-solving.",
              ],
              [
                "GitHub Wizard",
                "A Visual Studio Code extension built with the VS Code API to help developers find and run common Git commands quickly.",
              ],
              ["Topmate Clone", "A booking platform concept for one-to-one mentorship sessions and cohorts."],
              [
                "Web design builds",
                "Order Mate, K72, and Head Phone Era are among the creative web builds featured in my design portfolio.",
              ],
            ].map(([name, description]) => (
              <article key={name} className="rounded-[17px] border border-[#e2dac7] bg-[#f7f3e8] p-5">
                <h3 className="font-semibold text-[#39372e]">{name}</h3>
                <p className="mt-2 text-sm leading-6 text-[#625d4e]">{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-5 rounded-[22px] border border-[#d2c7ac] bg-[#292820] p-7 text-[#fbf8ef] sm:p-9">
          <p className="font-mono text-[10px] font-bold tracking-[.17em] text-[#d9a49a]">WHAT IS BYTEBIN?</p>
          <p className="mt-4 max-w-4xl text-lg leading-8 sm:text-xl">
            ByteBin is a developer workspace made by Tanush Patel. It combines project organization, GitHub repository tools, AI-powered
            code exploration and commit search, and collaboration, with Tlux as its task-oriented assistant.
          </p>
          <Link
            href="/docs"
            className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#f0b0a4] no-underline hover:text-white"
          >
            See how ByteBin works <ArrowUpRight size={15} />
          </Link>
        </section>

        <section className="mt-5 rounded-[22px] border border-[#d2c7ac] bg-[#fbf8ef] p-7 sm:p-9">
          <h2 className="text-2xl font-semibold tracking-[-.04em]">Find me online</h2>
          <div className="mt-5 flex flex-wrap gap-3">
            <ExternalLinkItem label="Developer portfolio" href={profileLinks[0].href} />
            <a href={profileLinks[1].href} target="_blank" rel="noreferrer" className={linkClass}>
              <Code2 size={15} /> GitHub
            </a>
            <a href={profileLinks[2].href} target="_blank" rel="noreferrer" className={linkClass}>
              <ExternalLink size={15} /> LinkedIn
            </a>
            <ExternalLinkItem label="Design portfolio" href={profileLinks[3].href} />
          </div>
          <div className="mt-7 flex flex-wrap gap-3 border-t border-[#e2dac7] pt-6">
            <a href="mailto:tanush000patel@gmail.com" className={linkClass}>
              <Mail size={15} /> tanush000patel@gmail.com
            </a>
            <a href="tel:+919729348173" className={linkClass}>
              <Phone size={15} /> +91 9729348173
            </a>
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 py-8 text-xs text-[#77715f]">
          <span>Tanush Patel · Developer, designer & creator of ByteBin</span>
          <Link href="/docs" className="text-[#625d4e] underline decoration-[#bcb29c] underline-offset-4">
            ByteBin handbook
          </Link>
        </footer>
      </div>
    </main>
  );
}
