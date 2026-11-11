"use client";

import { useMemo, useState, type ReactNode } from "react";
import { TransitionLink as Link } from "@/components/providers/PageTransition";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  Bot,
  Boxes,
  Braces,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  Code2,
  Compass,
  Database,
  GitBranch,
  GitCommitHorizontal,
  History,
  Layers3,
  ListChecks,
  Search,
  Server,
  Settings,
  ShieldCheck,
  Terminal,
  Workflow,
} from "lucide-react";

const sections = [
  { id: "codebase-brief", label: "ByteBin in brief", icon: Boxes, terms: "quick overview architecture workflows CLI services memory" },
  { id: "how-to-use", label: "How to use ByteBin", icon: ListChecks, terms: "steps walkthrough guide dashboard library GitHub Tlux notifications account" },
  { id: "overview", label: "What ByteBin is", icon: BookOpen, terms: "purpose product overview" },
  { id: "workspace", label: "Dashboard & workspace", icon: Layers3, terms: "dashboard activity notifications settings" },
  { id: "library", label: "Library & projects", icon: Database, terms: "repo repository files sub repo code id" },
  { id: "github", label: "GitHub & Git Control", icon: GitBranch, terms: "installation branch edit push" },
  { id: "code-ai", label: "Code AI & indexing", icon: Braces, terms: "rag embeddings context Gemini" },
  { id: "commit-finder", label: "Commit Finder", icon: GitCommitHorizontal, terms: "history search BM25 vector" },
  { id: "tlux", label: "Tlux assistant", icon: Bot, terms: "merchant connection repo create delete agent" },
  { id: "memory", label: "Memory & saved history", icon: History, terms: "Kafka PostgreSQL summaries conversation opt in" },
  { id: "cli", label: "byte CLI", icon: Terminal, terms: "login add push update whoami logout install" },
  { id: "data", label: "Data & databases", icon: Database, terms: "Postgres MongoDB Redis ImageKit" },
  { id: "architecture", label: "Architecture diagram", icon: Workflow, terms: "services data flow diagram" },
  { id: "services", label: "Services & APIs", icon: Server, terms: "Next Express API gateway file LLM email worker" },
  { id: "security", label: "Security & permissions", icon: ShieldCheck, terms: "JWT authorization secret key GitHub access" },
  { id: "local-dev", label: "Run ByteBin locally", icon: Terminal, terms: "npm run dev setup env Docker Kafka" },
  { id: "observability", label: "Logs & monitoring", icon: Search, terms: "Grafana Prometheus Loki Alloy metrics" },
  { id: "deployment", label: "Deployment", icon: ArrowDownToLine, terms: "Render deploy PostgreSQL Mongo Kafka hosting" },
  { id: "code-map", label: "Codebase map & FAQ", icon: Boxes, terms: "folders change feature question" },
];

function CodeBlock({ children }: { children: string }) {
  return <pre className="my-4 overflow-x-auto rounded-[16px] border border-[#e7e4d9] bg-[#242720] p-4 text-[12px] leading-6 text-[#e6eadf]"><code>{children}</code></pre>;
}

function DocSection({ id, eyebrow, title, children }: { id: string; eyebrow: string; title: string; children: ReactNode }) {
  return (
    <section id={id} data-doc-section={id} className="scroll-mt-8 border-b border-[#e8e3d7] py-12 first:pt-0 sm:py-14">
      <p className="mb-3 text-[10px] font-semibold uppercase tracking-[.2em] text-[#789078]">{eyebrow}</p>
      <h2 className="font-serif text-[clamp(29px,4vw,42px)] leading-[1.08] tracking-[-.045em] text-[#282922]">{title}</h2>
      <div className="doc-copy mt-5 space-y-4 text-[14px] leading-[1.8] text-[#68685f]">{children}</div>
    </section>
  );
}

function Note({ title, children }: { title: string; children: ReactNode }) {
  return <div className="my-5 rounded-[16px] border border-[#e5e5d7] bg-[#edf1e5] p-4"><p className="mb-1 text-[12px] font-semibold text-[#435a47]">{title}</p><div className="text-[12px] leading-6 text-[#667064]">{children}</div></div>;
}

export default function DocsView() {
  const [search, setSearch] = useState("");
  const filteredSections = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return sections;
    return sections.filter((section) => `${section.label} ${section.terms}`.toLowerCase().includes(query));
  }, [search]);

  return (
    <main className="min-h-screen bg-[#f8f7f0] text-[#282922]">
      <header className="sticky top-0 z-30 border-b border-[#e8e3d7] bg-[#fbfaf5]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[68px] max-w-[1480px] items-center justify-between px-5 sm:px-8">
          <div className="flex items-center gap-4">
            <Link href="/" aria-label="Back to ByteBin home" className="grid size-9 place-items-center rounded-[12px] bg-[#e8ede2] text-[#42634e] transition hover:bg-[#dce8d7]"><ArrowLeft size={17} /></Link>
            <span className="flex items-center gap-2.5 text-[15px] font-semibold tracking-[-.04em]"><span className="grid size-8 place-items-center rounded-[11px] bg-[#376e5e] text-white"><Code2 size={16} /></span>ByteBin <span className="font-normal text-[#a29e91]">/ Handbook</span></span>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/dashboard" className="hidden rounded-full px-4 py-2 text-[11px] font-medium text-[#6c6c62] no-underline transition hover:bg-[#efeee7] sm:block">Open workspace</Link>
            <Link href="/register" className="inline-flex items-center gap-2 rounded-full bg-[#292b24] px-4 py-2.5 text-[11px] font-semibold text-white no-underline transition hover:bg-[#42634e]">Get started <ArrowRight size={13} /></Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1480px] px-5 pb-20 pt-9 sm:px-8 sm:pt-14">
        <section className="relative overflow-hidden rounded-[28px] border border-[#e8e3d7] bg-[#eeefe4] px-6 py-8 sm:px-10 sm:py-11">
          <div className="pointer-events-none absolute -right-14 -top-24 size-[310px] rounded-full border border-[#d9dfd0] sm:size-[390px]" />
          <div className="pointer-events-none absolute -right-2 -top-12 size-[215px] rounded-full border border-[#d9dfd0] sm:size-[280px]" />
          <div className="relative max-w-[740px]">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#d9dfd0] bg-white/60 px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[.17em] text-[#637866]"><BookOpen size={13} /> The ByteBin handbook</div>
            <h1 className="font-serif text-[clamp(44px,7vw,78px)] leading-[.98] tracking-[-.065em] text-[#252720]">Understand the whole workspace.</h1>
            <p className="mt-5 max-w-[630px] text-[14px] leading-7 text-[#6e6e63] sm:text-[15px]">A practical guide to ByteBin: what each section does, where your code and conversations go, how Tlux uses memory, and how to work with the <code className="rounded bg-white/70 px-1.5 py-0.5 text-[12px]">byte</code> command line tool.</p>
            <div className="mt-7 flex flex-wrap gap-2 text-[10px] text-[#727269]">
              {["Product guide", "CLI walkthrough", "System architecture", "Data & security"].map((label) => <span key={label} className="rounded-full border border-[#d9dfd0] bg-white/55 px-3 py-1.5">{label}</span>)}
            </div>
            <a href="#codebase-brief" className="mt-6 inline-flex items-center gap-2 rounded-full border border-[#bdc9b4] bg-[#fbfaf5]/80 px-4 py-2.5 text-[10px] font-semibold text-[#4d684e] no-underline transition hover:bg-white">Read ByteBin in brief <ArrowRight size={13} /></a>
          </div>
        </section>

        <div className="mt-10 grid grid-cols-[230px_minmax(0,1fr)] items-start gap-10 max-[930px]:grid-cols-1 max-[930px]:gap-7">
          <aside className="sticky top-[84px] max-h-[calc(100vh-104px)] overflow-y-auto rounded-[20px] border border-[#e8e3d7] bg-[#fbfaf5] p-3 max-[930px]:static max-[930px]:max-h-none">
            <label htmlFor="docs-search" className="sr-only">Find a documentation section</label>
            <div className="flex h-10 items-center gap-2 rounded-[12px] border border-[#ece8dd] bg-white px-3 text-[#a19d91]"><Search size={14} /><input id="docs-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a section" className="min-w-0 flex-1 bg-transparent text-[11px] text-[#414239] outline-none placeholder:text-[#a7a397]" /></div>
            <p className="px-3 pb-1 pt-4 text-[9px] font-semibold uppercase tracking-[.15em] text-[#aaa596]">Documentation</p>
            <nav aria-label="Handbook contents" className="grid gap-0.5 max-[930px]:grid-cols-2 max-[600px]:grid-cols-1">
              {filteredSections.map(({ id, label, icon: Icon }) => <a key={id} href={`#${id}`} className="flex min-h-9 items-center gap-2.5 rounded-[10px] px-3 text-[10px] font-medium text-[#74746b] no-underline transition hover:bg-[#edf1e5] hover:text-[#3e5d48]"><Icon size={14} strokeWidth={1.8} />{label}</a>)}
              {filteredSections.length === 0 && <p className="px-3 py-3 text-[11px] text-[#928f84]">No matching section.</p>}
            </nav>
            <div className="mt-4 rounded-[13px] bg-[#f0efe7] p-3 text-[10px] leading-5 text-[#77766c]"><CircleHelp size={14} className="mb-1 text-[#71836e]" />This guide follows the current ByteBin codebase. Provider keys and service URLs depend on your environment.</div>
          </aside>

          <article className="min-w-0 rounded-[24px] border border-[#e8e3d7] bg-[#fffefa] px-6 py-9 sm:px-10 sm:py-12">
            <DocSection id="codebase-brief" eyebrow="Quick read · Product and codebase" title="ByteBin, in brief">
              <p>ByteBin is a developer workspace for managing code projects, working with GitHub repositories, using AI to understand code and commits, and collaborating with other ByteBin users. The Next.js app is the user-facing entry point; Express services handle repository, AI, file, and email work; PostgreSQL, MongoDB, and Kafka each have separate roles.</p>

              <Note title="Two repository workflows">The Library holds ByteBin-managed projects and files. Git Control works with GitHub repositories that the user has authorized through ByteBin’s GitHub App. The <code>byte</code> CLI uploads to the Library; it does not push to GitHub.</Note>

              <h3 className="mb-2 mt-7 text-[14px] font-semibold text-[#414239]">How a user works with ByteBin</h3>
              <ol className="ml-5 list-decimal space-y-2 marker:font-semibold marker:text-[#66816b]"><li>Create an account and open the dashboard.</li><li>Create a Library project or connect GitHub and choose an authorized repository.</li><li>Add Library files with the web app or CLI; in Git Control, browse GitHub files.</li><li>Index code before asking repository questions. Use Commit Finder to search a repository’s changes.</li><li>Ask Tlux to find an account, manage a Library project, or handle a connection request. Tlux confirms sensitive actions.</li><li>Review AI edits before applying them, then push GitHub changes only when ready.</li><li>Save a conversation explicitly if you want to continue it later.</li></ol>

              <h3 className="mb-2 mt-7 text-[14px] font-semibold text-[#414239]">What happens behind the screen</h3>
              <div className="grid gap-2 sm:grid-cols-2">{[
                ["Next.js app", "Pages, dashboard, authentication, protected API routes, PostgreSQL access, and GitHub integration."],
                ["API gateway", "Routes push/update, code Q&A, commit search, and Library file requests to backend services."],
                ["AI and code service", "Indexes code, retrieves relevant passages, processes code updates, and explains selected commits."],
                ["File service", "Reads and writes Library file documents in MongoDB."],
                ["History worker", "Consumes explicit save/delete events from Kafka and persists conversations to PostgreSQL."],
                ["Email service", "Sends account welcome messages through Resend when configured."],
              ].map(([name, description]) => <div key={name} className="rounded-[13px] border border-[#eeeade] bg-[#fcfbf6] p-3"><p className="text-[11px] font-semibold text-[#44463e]">{name}</p><p className="mt-1 text-[10px] leading-5 text-[#7e7c71]">{description}</p></div>)}</div>

              <h3 className="mb-2 mt-7 text-[14px] font-semibold text-[#414239]">Data and AI memory</h3>
              <p>PostgreSQL owns accounts, project metadata, permissions, notifications, saved conversations, and repository embeddings. MongoDB stores Library file documents. Kafka carries conversation-save events to a worker; it is not the permanent conversation store. With history saving off, no save event is published. Saved conversations and their summaries are stored in PostgreSQL and expire seven days after their last save.</p>
              <p>Repository Q&A splits text files into overlapping chunks, embeds them with Gemini, retrieves the five most relevant passages by default, and sends them to the configured chat model as context. Tlux uses recent messages plus a rolling summary for long conversations. This is request context and saved app data, not permanent memory inside the model.</p>

              <h3 className="mb-2 mt-7 text-[14px] font-semibold text-[#414239]">Use the CLI</h3>
              <CodeBlock>{`cd /path/to/ByteBin/byte\nnpm install && npm link\n\n# from the local project you want in the ByteBin Library\nbyte login\nbyte add .\nbyte push "Bytebin/my-project"`}</CodeBlock>
              <p>Use <code>byte update CODE-ID</code> to update an existing Library project, <code>byte whoami</code> to check the CLI session, and <code>byte logout</code> to end it. The CLI skips common secret and generated files; check the staged project before pushing.</p>

              <div className="mt-6 flex flex-wrap gap-3"><a href="#architecture" className="inline-flex items-center gap-2 rounded-full bg-[#e8eee3] px-4 py-2 text-[10px] font-semibold text-[#4d684e] no-underline transition hover:bg-[#dfe9d8]">See the architecture diagram <ArrowRight size={12} /></a><a href="/docs/bytebin-codebase-brief.md" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-[#e0dccf] px-4 py-2 text-[10px] font-semibold text-[#6b6a60] no-underline transition hover:bg-[#f7f5ed]">Open Markdown version <ArrowRight size={12} /></a></div>
            </DocSection>

            <DocSection id="how-to-use" eyebrow="Start here · User walkthrough" title="How to use ByteBin">
              <p>Sign in to ByteBin and use the dashboard sidebar to choose a workspace. The steps below walk through each main feature. The key choice at the start is whether your code belongs in the ByteBin Library or in a GitHub repository: they are separate workflows.</p>

              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  { icon: Layers3, title: "1. Start at Overview", href: "/dashboard", action: "Open the dashboard Overview to see your workspace summary, recent activity, projects, and connection requests. Use the sidebar to move between sections; the notification bell opens alerts." },
                  { icon: Database, title: "2. Create a Library project", href: "/dashboard/library", action: "Open Library → New entry. Enter a project name and description; optionally add a sub-project name and description, then choose Create. Search the Library to find entries, expand a project to inspect it, and use its code ID for CLI commands. Confirm before deleting: deletion cannot be undone." },
                  { icon: Terminal, title: "3. Upload code with the CLI", href: "#cli", action: "Install the local CLI once with npm install and npm link inside the byte folder. From your code folder, run byte login, byte add . (or name specific paths), then byte push CODE-ID. For an existing Library project, run byte update CODE-ID. Use byte whoami to check the session and byte logout when finished. This uploads to Library, not GitHub." },
                  { icon: GitBranch, title: "4. Work with GitHub", href: "/dashboard/git", action: "Open Git Control and connect GitHub by installing ByteBin’s GitHub App with access to the repositories you choose. Select an authorized repository and branch, open the workspace, inspect files, and ask its code assistant for help. Review a proposed change, apply it in the workspace, and use the push action only when you are ready to send it to GitHub." },
                  { icon: Braces, title: "5. Ask questions about code", href: "/dashboard/git", action: "Choose the Library or GitHub code workflow that contains your code. Index the repository before asking questions so ByteBin has searchable code context; re-index after important changes. Ask a focused question, review the answer and referenced context, and verify important details against the files." },
                  { icon: GitCommitHorizontal, title: "6. Find the commit behind a change", href: "/dashboard/commits", action: "Connect GitHub and grant access to the repository first. Open Commit finder, enter the repository and branch (for example, main), then ask a question such as “Where was the login flow implemented?” Review the matching commits and open their GitHub links to verify the result." },
                  { icon: Bot, title: "7. Use Tlux", href: "/dashboard/assistant", action: "Open AI Assistant, type a request, and press Send (or use voice input). Tlux can look up an account by merchant code, send a connection request, and create or delete Library projects and sub-projects. Review its confirmation prompt before an action is carried out. It does not push GitHub code or run arbitrary shell commands." },
                  { icon: History, title: "8. Continue a saved Tlux chat", href: "/dashboard/assistant", action: "Use New chat when you want a separate thread. Select Save history to keep the current conversation, then open History and select its title to continue later. Use the adjacent delete control to remove a saved conversation. Unsaved chats are not persisted through the history-save pipeline; saved chats are account-scoped and expire seven days after their last save." },
                  { icon: Compass, title: "9. Connect with another ByteBin user", href: "/dashboard/seeking-control", action: "Open Connections and enter the person’s merchant code, then select Search. Check the matched profile and choose the connection request action. Use the incoming/outgoing request lists to accept or reject requests, or disconnect an existing connection. Sharing and visibility controls apply to connected users." },
                  { icon: Bell, title: "10. Review activity and alerts", href: "/dashboard/notifications", action: "Open Activity from the sidebar or click the notification bell. Select an unread item to mark it read; use Mark all read to clear the unread state for all listed notifications." },
                  { icon: Settings, title: "11. Manage your account", href: "/dashboard/settings", action: "Open Settings to edit the available profile preferences, set or change a password, and toggle the notification indicator for this browser. Account deletion is permanent and requires typing DELETE to confirm. Use Log out in the sidebar to end the session." },
                ].map(({ icon: Icon, title, href, action }) => (
                  <div key={title} className="rounded-[16px] border border-[#eeeade] bg-[#fcfbf6] p-4">
                    <h3 className="flex items-center gap-2 text-[12px] font-semibold text-[#44463e]"><Icon size={15} className="shrink-0 text-[#66816b]" />{title}</h3>
                    <p className="mt-2 text-[11px] leading-[1.75] text-[#77766c]">{action}</p>
                    <a href={href} className="mt-3 inline-flex items-center gap-1 text-[10px] font-semibold text-[#4c6b51] no-underline hover:text-[#2f4d36]">{href.startsWith("#") ? "Read CLI details" : "Open this section"}<ArrowRight size={12} /></a>
                  </div>
                ))}
              </div>

              <Note title="If something is missing">GitHub actions require an installed GitHub App with repository access. AI and code search require the relevant services and provider credentials to be configured. Your available data and controls are scoped to your signed-in account and its permissions.</Note>
            </DocSection>

            <DocSection id="overview" eyebrow="01 · Product" title="What ByteBin is">
              <p>ByteBin is a developer workspace for managing code projects, working with GitHub repositories, asking AI questions about code, searching commit history, and collaborating with other ByteBin accounts. <strong className="font-semibold text-[#414239]">Tlux</strong> is its action-taking assistant.</p>
              <p>There are two different code paths that are easy to confuse: the <strong className="font-semibold text-[#414239]">Library</strong> stores ByteBin-managed project files, including files uploaded with the CLI; <strong className="font-semibold text-[#414239]">Git Control</strong> connects to GitHub and works against repositories granted to ByteBin’s GitHub App. The CLI pushes files into the ByteBin Library, not directly to GitHub.</p>
              <div className="grid gap-3 sm:grid-cols-3">
                {[{ title: "Organize", text: "Library projects, files, and sub-projects." }, { title: "Understand", text: "Repository Q&A and commit discovery." }, { title: "Collaborate", text: "Connections, visibility, and shared work." }].map((item) => <div key={item.title} className="rounded-[15px] border border-[#eeeade] bg-[#fcfbf6] p-4"><p className="text-[12px] font-semibold text-[#44463e]">{item.title}</p><p className="mt-1 text-[11px] leading-5 text-[#828075]">{item.text}</p></div>)}
              </div>
            </DocSection>

            <DocSection id="workspace" eyebrow="02 · Navigation" title="Dashboard and workspace">
              <p>The dashboard sidebar is the main navigation. <strong className="font-semibold text-[#414239]">Overview</strong> summarizes your projects, activity, and connection requests. <strong className="font-semibold text-[#414239]">Library</strong> opens ByteBin projects; <strong className="font-semibold text-[#414239]">Git Control</strong> opens GitHub repositories; <strong className="font-semibold text-[#414239]">Commit finder</strong> searches repository history; and <strong className="font-semibold text-[#414239]">AI Assistant</strong> opens Tlux.</p>
              <p><strong className="font-semibold text-[#414239]">Connections</strong> manages account relationships and requests. <strong className="font-semibold text-[#414239]">Activity</strong> shows notifications. <strong className="font-semibold text-[#414239]">Settings</strong> contains account preferences and security actions. The bell control opens notifications without leaving the current page.</p>
              <p>On smaller screens, the sidebar becomes a bottom navigation strip. Page changes use the dashboard’s content transition while keeping the sidebar in place.</p>
            </DocSection>

            <DocSection id="library" eyebrow="03 · ByteBin projects" title="Library, projects, and files">
              <p>A Library project is a ByteBin-owned container with a stable project ID and a readable code ID such as <code>Bytebin/project-name</code>. A project can contain named sub-projects, whose IDs follow the form <code>Bytebin/project-name/sub-project</code>. The code ID is the identifier used by CLI push and update commands.</p>
              <ol className="ml-5 list-decimal space-y-2 marker:font-semibold marker:text-[#66816b]"><li>Create a project from the Library, dashboard shortcut, or Tlux after confirming the action.</li><li>Add or upload files, or use the CLI to stage and push a folder.</li><li>Open the project to browse the file tree, review its files, and use code-aware assistance where indexing is available.</li><li>Use sharing controls to manage visibility for accepted connections.</li></ol>
              <p>PostgreSQL stores project ownership, IDs, names, and sub-project metadata. MongoDB stores the repository file documents. Those stores share the PostgreSQL project UUID so the API can enforce ownership across both.</p>
              <Note title="Library is not a GitHub mirror">A Library project is managed by ByteBin. GitHub repositories are a separate integration under Git Control. Use the Library for CLI uploads; use Git Control when you want to work with a repository hosted on GitHub.</Note>
            </DocSection>

            <DocSection id="github" eyebrow="04 · GitHub integration" title="GitHub and Git Control">
              <p>Connect GitHub by installing ByteBin’s GitHub App and selecting the repositories that the installation may access. ByteBin records the installation and repository metadata, then uses installation credentials when it reads a repository tree, file, or commit.</p>
              <p>In Git Control, choose an authorized repository, open a workspace, inspect files, and ask the repository assistant for an edit. Review the proposed changes in the workspace. Applying a proposal changes the workspace; pushing is a separate action that sends the changes to GitHub and records the resulting commit status.</p>
              <p>Disconnecting the integration revokes the app installation from the connected GitHub account. A repository not granted in the installation is not available through Git Control.</p>
              <div className="flex flex-wrap gap-2"><span className="rounded-full bg-[#e8eee3] px-3 py-1.5 text-[10px] text-[#4d684e]">Connect installation</span><ChevronRight size={15} className="mt-1 text-[#aaa79b]" /><span className="rounded-full bg-[#e8eee3] px-3 py-1.5 text-[10px] text-[#4d684e]">Choose repository</span><ChevronRight size={15} className="mt-1 text-[#aaa79b]" /><span className="rounded-full bg-[#e8eee3] px-3 py-1.5 text-[10px] text-[#4d684e]">Review edits</span><ChevronRight size={15} className="mt-1 text-[#aaa79b]" /><span className="rounded-full bg-[#e8eee3] px-3 py-1.5 text-[10px] text-[#4d684e]">Push when ready</span></div>
            </DocSection>

            <DocSection id="code-ai" eyebrow="05 · Repository intelligence" title="Code indexing and repository AI">
              <p>Repository Q&A uses retrieval augmented generation (RAG). When a repository is indexed, ByteBin takes text files, splits their contents into overlapping chunks, asks Gemini for embeddings, then stores each chunk and embedding in PostgreSQL. Binary files containing NUL bytes are skipped.</p>
              <p>When you ask a question, ByteBin embeds the question, calculates cosine similarity against that project’s indexed chunks, and selects the most relevant passages (five by default). The selected file paths and text are passed to the chat model as context. The answer can include the previous conversation messages supplied by the chat UI.</p>
              <p>In Git Control, the AI edit flow uses repository files and a proposed change. It does not automatically push a change: review and push remain explicit steps.</p>
              <Note title="Indexing must happen first">If a project has not been indexed, code search has no saved embeddings to retrieve. Re-index after important repository changes so answers can use current code. Embeddings use the configured Gemini model; chat uses the configured Groq model.</Note>
            </DocSection>

            <DocSection id="commit-finder" eyebrow="06 · Change discovery" title="Commit Finder">
              <p>Commit Finder starts with commit data from an authorized GitHub repository. It ranks candidate commits using lexical matching (BM25) and, when embeddings are available, semantic similarity. The retrieval mode can combine those rankings; if semantic retrieval fails, the service falls back to lexical results.</p>
              <p>Relevant commit messages and available file or diff summaries are sent to the configured chat model. The response is constrained to the retrieved commits and includes the commit IDs and links so you can verify the result on GitHub. Embeddings are cached in PostgreSQL by repository and commit SHA to avoid embedding the same history repeatedly.</p>
            </DocSection>

            <DocSection id="tlux" eyebrow="07 · Tlux assistant" title="What Tlux can do">
              <p>Tlux is an authenticated assistant that can use ByteBin tools. In the current implementation it can find an account by merchant code, send a connection request, create a Library project or sub-project, and delete one. It should ask before sending a connection request and before creating or deleting a project.</p>
              <p>Tlux does not run arbitrary shell commands or write directly to a GitHub repository. For code questions, use the repository assistant; for GitHub changes, use Git Control and review the proposed edit. Tlux’s replies are formatted in Markdown and the UI keeps the active thread while you work.</p>
              <p>The assistant uses the configured Groq chat model. If the model provider or required credentials are unavailable, an assistant request can fail; account, project, and connection actions also depend on ByteBin’s authenticated API and database.</p>
            </DocSection>

            <DocSection id="memory" eyebrow="08 · User-controlled persistence" title="Conversation memory and saved history">
              <p>LLM memory here has two parts: <strong className="font-semibold text-[#414239]">working context</strong> is the recent conversation sent with the next request, and <strong className="font-semibold text-[#414239]">saved history</strong> is the durable conversation you explicitly choose to keep. Tlux also summarizes older turns so a long saved conversation can retain goals, decisions, and unresolved questions while sending a bounded recent transcript to the model.</p>
              <div className="my-5 grid gap-2 rounded-[18px] border border-[#e8e5d9] bg-[#fcfbf6] p-4 text-[11px] sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-center"><span className="rounded-[12px] bg-white p-3 text-center">You select <strong className="block text-[#414239]">Save history</strong></span><ArrowRight size={15} className="mx-auto rotate-90 text-[#8c9988] sm:rotate-0" /><span className="rounded-[12px] bg-white p-3 text-center">Next.js publishes <strong className="block text-[#414239]">Kafka event</strong></span><ArrowRight size={15} className="mx-auto rotate-90 text-[#8c9988] sm:rotate-0" /><span className="rounded-[12px] bg-white p-3 text-center">Worker writes <strong className="block text-[#414239]">PostgreSQL</strong></span></div>
              <p>If saving is off, the history save endpoint does not publish a save event. When saving is on, the API confirms only after Kafka acknowledges the event; the worker validates it, retries transient database errors, and upserts the conversation. Saved assistant conversations keep their messages and summary in PostgreSQL and expire seven days after the most recent save. The conversation list is scoped to the signed-in account.</p>
              <p>This is application memory, not model training or an unlimited permanent memory. The summary and recent messages are context for later requests; they do not change the model itself. Deleting a saved conversation queues a delete event through the same Kafka topic.</p>
            </DocSection>

            <DocSection id="cli" eyebrow="09 · Developer tool" title="Use the byte command line tool">
              <p>The <code>byte</code> CLI lets a developer send local text files to a ByteBin Library project. It stages a list of files under the project’s <code>.byte/</code> folder, then authenticates and sends those files through the gateway’s push or update endpoint.</p>
              <p>For a local checkout, link the CLI package once:</p>
              <CodeBlock>{`cd /path/to/ByteBin/byte\nnpm install\nnpm link`}</CodeBlock>
              <p>Then, from the project folder you want to upload:</p>
              <CodeBlock>{`byte login\nbyte whoami\nbyte add .\nbyte push "Bytebin/my-project"`}</CodeBlock>
              <p>Useful commands:</p>
              <div className="overflow-x-auto rounded-[14px] border border-[#ece8dc]"><table className="w-full min-w-[520px] border-collapse text-left text-[11px]"><thead className="bg-[#f5f4ed] text-[9px] uppercase tracking-[.12em] text-[#969286]"><tr><th className="px-4 py-3">Command</th><th className="px-4 py-3">What it does</th></tr></thead><tbody className="divide-y divide-[#eeebdf] text-[#6d6c62]"><tr><td className="px-4 py-3 font-mono text-[#49644e]">byte login</td><td className="px-4 py-3">Signs in and stores a CLI session.</td></tr><tr><td className="px-4 py-3 font-mono text-[#49644e]">byte add .</td><td className="px-4 py-3">Stages readable project files recursively.</td></tr><tr><td className="px-4 py-3 font-mono text-[#49644e]">byte add src/file.ts</td><td className="px-4 py-3">Stages only the selected paths.</td></tr><tr><td className="px-4 py-3 font-mono text-[#49644e]">byte push CODE-ID</td><td className="px-4 py-3">Creates or pushes staged files to a Library project.</td></tr><tr><td className="px-4 py-3 font-mono text-[#49644e]">byte update CODE-ID</td><td className="px-4 py-3">Updates the existing project or sub-project.</td></tr><tr><td className="px-4 py-3 font-mono text-[#49644e]">byte whoami</td><td className="px-4 py-3">Shows the active CLI account/session status.</td></tr><tr><td className="px-4 py-3 font-mono text-[#49644e]">byte logout</td><td className="px-4 py-3">Revokes and removes saved CLI credentials.</td></tr></tbody></table></div>
              <p>The CLI skips hidden directories, <code>node_modules</code>, build outputs, environment files, private keys, and other generated files. A file over 10 MB stops the staging operation. Review the staged project before pushing if it contains private or generated content.</p>
              <p>Credentials are stored with restrictive file permissions in <code>~/.bytebin/credentials.json</code> and a project-local <code>.byte/index.json</code>. The CLI creates a <code>.byte/.gitignore</code> so the staging file is not accidentally committed. The short access token is refreshed using the longer-lived CLI token. The CLI token expires after seven days without use and its expiry slides forward when refreshed.</p>
              <Note title="Local link vs published package">This repository contains the CLI package source. The steps above use <code>npm link</code> to run this checkout; they do not assume the package is published to npm.</Note>
            </DocSection>

            <DocSection id="data" eyebrow="10 · Persistence map" title="Where ByteBin data lives">
              <div className="overflow-x-auto rounded-[14px] border border-[#ece8dc]"><table className="w-full min-w-[560px] border-collapse text-left text-[11px]"><thead className="bg-[#f5f4ed] text-[9px] uppercase tracking-[.12em] text-[#969286]"><tr><th className="px-4 py-3">Store</th><th className="px-4 py-3">Main data</th><th className="px-4 py-3">Used by</th></tr></thead><tbody className="divide-y divide-[#eeebdf] text-[#6d6c62]"><tr><td className="px-4 py-3 font-semibold text-[#45473e]">PostgreSQL</td><td className="px-4 py-3">Accounts, tokens, Library metadata, GitHub installations, connections, notifications, conversations, code and commit embeddings.</td><td className="px-4 py-3">Next.js app, AI service, history worker</td></tr><tr><td className="px-4 py-3 font-semibold text-[#45473e]">MongoDB</td><td className="px-4 py-3">Library repository documents and file content.</td><td className="px-4 py-3">File service and code indexing</td></tr><tr><td className="px-4 py-3 font-semibold text-[#45473e]">Kafka</td><td className="px-4 py-3">Temporary event stream for explicit conversation save/delete operations.</td><td className="px-4 py-3">Next.js producer and chat-history worker</td></tr><tr><td className="px-4 py-3 font-semibold text-[#45473e]">Upstash Redis</td><td className="px-4 py-3">Optional, best-effort caches for user, project, and library reads.</td><td className="px-4 py-3">Next.js app when configured</td></tr></tbody></table></div>
              <p>PostgreSQL is the system of record for account and project identity. MongoDB is still part of the current implementation for Library file documents. The search vectors are stored as JSONB and cosine similarity is calculated in the AI service; this codebase does not require a separate vector database.</p>
            </DocSection>

            <DocSection id="architecture" eyebrow="11 · System map" title="ByteBin architecture">
              <p>Follow the main requests from the web app and CLI through the API gateway, private services, model providers, and data stores. The dashed Kafka path is conditional: it is used only when a user saves or deletes conversation history.</p>
              <div className="overflow-hidden rounded-[18px] border border-[#e7e3d8] bg-[#f7f7f1]">
                <iframe title="Interactive ByteBin service architecture" src="/docs/bytebin-architecture.html" loading="lazy" className="h-[720px] w-full border-0 max-[700px]:h-[600px]" />
              </div>
              <a href="/docs/bytebin-architecture.html" target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 text-[11px] font-semibold text-[#4c6b51] no-underline hover:text-[#2f4d36]">Open the interactive diagram in a new tab <ArrowRight size={13} /></a>
              <p className="mt-4 text-[11px] text-[#929084]">The diagram includes source references pinned to the repository revision used when it was generated. It describes the application architecture, not a guarantee of a particular hosting provider’s deployment topology.</p>
            </DocSection>

            <DocSection id="services" eyebrow="12 · Runtime map" title="Services and APIs">
              <div className="grid gap-2 sm:grid-cols-2">{[
                ["Next.js client", "Port 3000 by default. UI, sign-in, protected API routes, Tlux, GitHub App integration, PostgreSQL access, and email requests."],
                ["API gateway", "Express on 8008. Routes push/update, repository RAG, commit search, and internal Library file operations."],
                ["AI & code service", "Express on 8009. Applies code push/update operations, indexes repositories, answers code questions, and ranks commits."],
                ["File service", "Express on 8011. Internal repository file create/read/update/delete operations backed by MongoDB."],
                ["Email service", "Express on 8012. Validates an internal API key and sends best-effort welcome messages through Resend."],
                ["History worker", "Kafka consumer. Validates saved-history events, writes them to PostgreSQL, retries transient DB errors, and prunes expired rows."],
              ].map(([name, description]) => <div key={name} className="rounded-[14px] border border-[#eeeade] bg-[#fcfbf6] p-4"><p className="text-[11px] font-semibold text-[#44463e]">{name}</p><p className="mt-1 text-[10px] leading-5 text-[#7e7c71]">{description}</p></div>)}</div>
              <p>Service ports are defaults for local development; each process can be configured with environment variables. The gateway and internal service URLs should be private in a production environment.</p>
            </DocSection>

            <DocSection id="security" eyebrow="13 · Trust boundaries" title="Authentication, access, and safety">
              <ul className="ml-5 list-disc space-y-2 marker:text-[#789078]"><li>Protected Next.js API routes validate the caller’s access token and resolve the user before reading or changing account data.</li><li>GitHub requests use an installation token and check that the selected repository belongs to an installation for that user.</li><li>The gateway’s repository routes and internal email/file endpoints use shared service keys; keep those values server-side and private.</li><li>CLI credentials are written with restrictive permissions. The CLI filters common secrets and generated files, but you should still review staged files before pushing.</li><li>Tlux asks for confirmation before sending a connection request or deleting a Library project. Git Control keeps applying an AI edit and pushing it as distinct user actions.</li><li>Deleting an account cascades through its owned relational data; external provider credentials and Mongo documents also have cleanup code paths.</li></ul>
              <Note title="Keep secrets out of the browser">Database URLs, AI provider keys, GitHub App private keys, service keys, Kafka credentials, and email provider keys belong in server environment settings. Never add them to a `NEXT_PUBLIC_` variable or commit a real `.env` file.</Note>
            </DocSection>

            <DocSection id="local-dev" eyebrow="14 · Developer setup" title="Run ByteBin locally">
              <p>ByteBin is a monorepo with separate Node/Next packages. Install dependencies in the root and each service package, then create local environment files from the matching examples. You will need PostgreSQL, MongoDB, configured AI provider credentials for AI features, GitHub App settings for Git Control, and Docker for local Kafka and the observability profile.</p>
              <CodeBlock>{`# from the repository root\nnpm install\nnpm install --prefix client\nnpm install --prefix api-gateway\nnpm install --prefix llms-service\nnpm install --prefix file-service\nnpm install --prefix chat-worker\nnpm install --prefix email-service\n\n# copy the relevant .env.example files to local .env files,\n# fill in local credentials, then start the services\nnpm run dev`}</CodeBlock>
              <p>The root <code>npm run dev</code> starts Kafka, starts the monitoring profile, and launches the client, gateway, AI service, file service, history worker, and email service together. It does <strong className="font-semibold text-[#414239]">not</strong> provision PostgreSQL, MongoDB, GitHub App credentials, or model-provider keys for you. Check each package’s <code>.env.example</code> for the variables it reads.</p>
              <p>For a smaller loop, run <code>npm run dev --prefix client</code> for the web app and start only the required backend services. The root <code>npm run start</code> starts backend services; start the production Next.js client separately with <code>npm run start --prefix client</code>.</p>
              <p>To run the CLI against local ByteBin, link it using the commands in the CLI section and keep its default auth URL at <code>http://localhost:3000</code> and gateway at <code>http://localhost:8008</code>, or configure the corresponding CLI options/environment values.</p>
            </DocSection>

            <DocSection id="observability" eyebrow="15 · Operations" title="Logs, metrics, and monitoring">
              <p>ByteBin’s optional local monitoring stack uses Prometheus to scrape service metrics, Loki to store logs, Alloy to collect and forward log files, and Grafana to display dashboards. Kafka Exporter exposes Kafka broker and consumer-topic metrics. The compose profile binds its dashboards and service ports to localhost by default.</p>
              <CodeBlock>{`npm run monitoring       # start Grafana, Prometheus, Loki, Alloy, Kafka Exporter\nnpm run monitoring:down  # stop the observability containers\nnpm run kafka             # start local Kafka only\nnpm run kafka:down        # stop the compose stack`}</CodeBlock>
              <p>Open Grafana at <code>http://localhost:3001</code> and Prometheus at <code>http://localhost:9090</code>. Configure credentials in the root environment rather than relying on the local development defaults. Logs need to be written where the Alloy configuration can read them; metrics endpoints are instrumented by the web app and services.</p>
            </DocSection>

            <DocSection id="deployment" eyebrow="16 · Hosting" title="Deploying ByteBin">
              <p>The repository includes a Render Blueprint and a setup note for connecting hosted PostgreSQL, MongoDB, and Kafka. The web app and API gateway are public entry points; file, AI, email, and worker services should communicate over private service addresses wherever the host supports it.</p>
              <p>Deployment still requires you to create provider accounts and enter private credentials. Set database URLs, model keys, GitHub App values, service API keys, Kafka TLS/SASL details, email-provider credentials, public app URL, and CORS/trusted-proxy settings in the hosting dashboard.</p>
              <p>Review the step-by-step checklist before deploying:</p>
              <a href="/docs/deployment-render.md" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-[#dcd9cd] bg-white px-4 py-2 text-[11px] font-semibold text-[#4c6b51] no-underline hover:bg-[#edf1e5]">Read the Render deployment guide <ArrowRight size={13} /></a>
              <Note title="Backups and expiration">Conversation history expires after seven days. Database backups, retention, access policies, provider quotas, and service availability are controlled by your deployment configuration.</Note>
            </DocSection>

            <DocSection id="code-map" eyebrow="17 · Find your way around" title="Codebase map and common questions">
              <div className="grid gap-2 sm:grid-cols-2">{[
                ["client/src/app", "Next.js routes, API handlers, and dashboard pages."],
                ["client/src/features", "Product features: auth, assistant, dashboard, Git, commits, landing, and docs."],
                ["client/src/server", "Authentication, PostgreSQL repositories, GitHub integration, Kafka producer, and service clients."],
                ["api-gateway/src", "Express route registration, controllers, middleware, and service proxies."],
                ["llms-service/src", "AI-powered code push/update, RAG, commit retrieval, and model adapters."],
                ["file-service/src", "MongoDB connection, repository model, and Library file operations."],
                ["chat-worker/src", "Kafka history consumer and PostgreSQL persistence."],
                ["byte/bin", "The `byte` CLI entry point and staging, auth, push, and update commands."],
                ["monitoring/", "Prometheus, Loki, Alloy, Grafana, metrics, and alert rules."],
                ["docs/", "Deployment notes and architecture documentation."],
              ].map(([path, description]) => <div key={path} className="rounded-[13px] border border-[#eeeade] bg-[#fcfbf6] p-3"><code className="text-[10px] font-semibold text-[#4d684e]">{path}</code><p className="mt-1 text-[10px] leading-5 text-[#7e7c71]">{description}</p></div>)}</div>
              <div className="mt-6 space-y-3">
                <details className="group rounded-[13px] border border-[#eeeade] bg-[#fcfbf6] p-4"><summary className="cursor-pointer list-none text-[11px] font-semibold text-[#484a42]">Does ByteBin use PostgreSQL or MongoDB?<span className="float-right text-[#82917c] group-open:rotate-90"><ChevronRight size={15} /></span></summary><p className="mt-3 text-[11px] leading-6 text-[#77756b]">Both in the current codebase. PostgreSQL owns accounts, access relationships, project metadata, conversation history, and code/commit embeddings. MongoDB stores Library repository documents and code files.</p></details>
                <details className="group rounded-[13px] border border-[#eeeade] bg-[#fcfbf6] p-4"><summary className="cursor-pointer list-none text-[11px] font-semibold text-[#484a42]">Does ByteBin save every AI conversation automatically?<span className="float-right text-[#82917c] group-open:rotate-90"><ChevronRight size={15} /></span></summary><p className="mt-3 text-[11px] leading-6 text-[#77756b]">No. The explicit Save history action publishes a history event. With saving off, the save endpoint does not send an event to Kafka or write that conversation to the history tables.</p></details>
                <details className="group rounded-[13px] border border-[#eeeade] bg-[#fcfbf6] p-4"><summary className="cursor-pointer list-none text-[11px] font-semibold text-[#484a42]">Does `byte push` push to GitHub?<span className="float-right text-[#82917c] group-open:rotate-90"><ChevronRight size={15} /></span></summary><p className="mt-3 text-[11px] leading-6 text-[#77756b]">No. It uploads staged code into a ByteBin Library project. GitHub edits and pushes happen in Git Control through the GitHub App integration.</p></details>
                <details className="group rounded-[13px] border border-[#eeeade] bg-[#fcfbf6] p-4"><summary className="cursor-pointer list-none text-[11px] font-semibold text-[#484a42]">Where do I find service API documentation?<span className="float-right text-[#82917c] group-open:rotate-90"><ChevronRight size={15} /></span></summary><p className="mt-3 text-[11px] leading-6 text-[#77756b]">The Express services mount Swagger UI at `/api-docs` on their local service ports. The Next.js app also exposes application API routes under `/api`.</p></details>
              </div>
            </DocSection>

            <footer className="flex flex-col gap-4 pt-8 text-[10px] text-[#999589] sm:flex-row sm:items-center sm:justify-between">
              <span className="inline-flex items-center gap-2"><CheckCircle2 size={14} className="text-[#789078]" />ByteBin handbook · product and engineering guide</span>
              <a href="#overview" className="inline-flex items-center gap-1 font-semibold text-[#647b66] no-underline hover:text-[#3e5d48]">Back to top <ArrowRight size={12} className="-rotate-90" /></a>
            </footer>
          </article>
        </div>
      </div>
    </main>
  );
}
