# ByteBin UI design

This guide documents the current ByteBin interface across the product: the public landing page, authentication flow, dashboard workspace, code view, and handbook/docs. It is grounded in the implemented UI in `client/src`.

## Brand direction

- **Clear and maker-friendly.** ByteBin explains code, repository, and AI workflows in plain language. The product voice is direct, calm, and practical.
- **Warm, paper-like, and editorial.** The interface favors warm off-white canvases, ink text, thin borders, and tactile accents instead of glossy gradients or dark SaaS chrome.
- **Product first.** Screens show real workspace concepts: repositories, code IDs, commits, AI context, requests, notifications, and saved history.
- **Distinct surfaces, shared DNA.** Marketing, auth, docs, and the signed-in workspace use different layouts, but they share the same warm palette family, Geist typography, rounded/rectilinear controls, and restrained motion.

## Design systems by surface

### Public landing (`/`)

- **Mood:** editorial poster / notebook cover. A large framed paper panel sits on a warm canvas.
- **Structure:** `LandingView` renders a sticky site header, hero, highlights grid, “Chapter 01 / Code in context” bin-index section, platform overview, workflow/value section, and a dark closing CTA/footer.
- **Hero:** oversized display type (“BUILD WITH CONTEXT”), a centered ByteBuddy mascot/figure, chapter markers, status labels, and a coral “Enter the workspace” CTA.
- **Visual details:** dotted-paper background, barcode-style project mark, ruled/chapter labels, rounded stamp CTA, bordered feature cards, and a technical figure panel with a subtle grid background.
- **Primary actions:** `Start building` / register, `Log in`, `Open workspace` (when signed in), and in-page section anchors.

### Authentication (`/login`, `/register`)

- **Mood:** quiet and focused, matching the landing canvas.
- **Structure:** `AuthPageShell` provides the sticky brand header and page frame; `AuthView` composes the pitch + form card.
- **Layout:** two-column on desktop (pitch/copy left, form card right), collapsing to a single column on small screens.
- **Form card:** white/paper surface, thin border, clear field labels, inline validation/errors, social auth buttons, and a legal notice.
- **Copy:** short, encouraging copy (“Build better, starting today”, “Welcome back to your workspace”).

### Dashboard workspace (`/dashboard/*`)

- **Mood:** light utility workspace with warm parchment tones and sage green accents.
- **Shell:** `DashboardShell` provides the signed-in frame, auth gate/redirect, page title strip, notification modal trigger, and mobile-aware layout.
- **Navigation:** `DashboardSidebar` is a left rail on desktop and a bottom nav on small screens. It includes brand, grouped nav items, notifications, settings, docs, account summary, and logout.
- **Page pattern:** most dashboard pages use a compact heading block (`eyebrow / large title / supporting sentence`) followed by cards, lists, tables, or tool panels.
- **Primary workspace areas:**
  - **Overview:** greeting, stat cards, recent projects, quick-launch actions, and recent activity.
  - **Library:** create/search/manage ByteBin projects and sub-projects, copy code IDs, open code view.
  - **Git Control:** connect GitHub App, browse authorized repos, open repo workspace.
  - **Code view (`/code/[projectId]`):** full-screen editor-style workspace with file tree, code pane, metadata/details, and repo chat/AI actions.
  - **Commit Finder:** repository/branch selection, natural-language query, commit results and answer.
  - **AI Assistant (Tlux):** chat UI with suggestions, history, save/delete conversation, voice input, and Markdown replies.
  - **Connections / Seeking Control:** tabbed people/requests/connected libraries/management flows.
  - **Activity / Notifications:** filterable notification list with read/unread state.
  - **Settings:** profile/avatar, merchant code, password/session controls, notification preference, and danger-zone account deletion.

### Docs / handbook (`/docs`)

- **Mood:** calm documentation/reference page.
- **Structure:** sticky docs header, hero summary card, searchable side index, and long-form content sections.
- **Style:** soft green/olive accents, white content surface, rounded section cards, and code blocks with dark terminals.

## Color tokens

The UI is primarily styled with Tailwind utilities. The colors below are the recurring implemented tokens.

| Token | Value | Use |
| --- | --- | --- |
| App canvas | `#FBF8EF` | Global body/landing/auth canvas |
| Landing paper | `#F5EDD9` | Landing frame, header/footer surfaces |
| Paper white | `#FFFDF7` / `#FFFDF8` | Dashboard surfaces, cards, docs content |
| Workspace canvas | `#F5F2E9` | Dashboard app background |
| Docs canvas | `#F8F7F0` / `#FBFAF5` | Docs background/header surfaces |
| Ink | `#292822` / `#252721` / `#171916` | Primary text, primary dark buttons |
| Muted ink | `#77736A` / `#74776D` / `#6E6E63` | Supporting copy and metadata |
| Line | `#D8D5CC` / `#E8E3D8` / `#D6CBB3` | Borders and dividers |
| ByteBin sage | `#376E5E` / `#315C4D` / `#42634E` | Brand accent, active nav, links, workspace emphasis |
| Sage tint | `#E2EDE4` / `#D8E8DC` / `#E8EDE2` | Soft status/surface accents |
| Coral accent | `#DF8175` / `#D7796E` / `#C1685E` | Landing CTAs, highlights, focus/warm accents |
| Blue accent | `#6B879D` / `#6F899E` | Secondary landing accent |
| Warm highlight | `#D9FF84` / `#E4D59B` | Small highlights/notes where used |
| Danger | `#8D4437` / `#B66A58` | Destructive/error states |
| Code/dark surface | `#242720` / `#252721` | Code blocks, dark CTA/footer surfaces |

## Typography

- **Primary UI font:** Geist Sans (`--font-geist-sans`) for body, controls, labels, and most headings.
- **Monospace:** Geist Mono (`--font-geist-mono`) and Tailwind mono utilities for code IDs, metadata, commit SHAs, terminal snippets, and technical labels.
- **Display/editorial:** large landing headlines use Impact/Haettenschweiler/Arial Narrow fallbacks; some editorial headings use serif (`font-serif`, Georgia/Times fallback in places).
- **Hierarchy:** page/section titles are large and tightly tracked; metadata uses small uppercase mono/sans labels with generous letter spacing.

## Layout and component patterns

- **Containers:** centered max-width layouts (`max-w-[...]`, `CONTENT_WIDTH` for auth) with generous horizontal padding.
- **Landing frame:** rounded bordered panel with shadow and dotted texture over the page canvas.
- **Cards:** rounded or lightly squared cards with thin borders, soft fills, and occasional hard offset shadows on landing.
- **Buttons/links:** native links for navigation, buttons for actions. Primary actions are dark or coral filled; secondary actions are outlined/ghost.
- **Forms:** labeled inputs, visible focus states, inline field errors, and clear submit/loading states.
- **Data display:** stat cards, project rows, repo lists, commit cards, notification items, tabs, and sidebars.
- **Code workspace:** full-height split layout (tree / editor / details-chat) with scrollable panes and visible custom scrollbar styling for `.git-workspace-scroll`.
- **Overlays/feedback:** toast container (`ToastContainer`), modal-style notification panel, confirmation states for destructive actions.

## Motion and scrolling

- **Page transitions:** `PageTransition` provides animated route transitions (default cover/reveal and dashboard-specific branded transition).
- **Smooth scrolling:** `SmoothScroll` enables Lenis + GSAP ScrollTrigger sync for smooth wheel/anchor behavior.
- **Local motion:** Framer Motion is used for selective entrances/transitions (auth, settings tab/content, toasts).
- **Reduced motion:** respect `prefers-reduced-motion` by disabling/reducing smooth-scroll and animation durations.
- **Rule of thumb:** motion should support orientation and polish; it must not block reading, editing, or navigation.

## Interaction and accessibility

- Use semantic controls: links for navigation, buttons for actions, form controls for input.
- Keep keyboard focus visible (`focus-visible` outlines are styled globally for key surfaces).
- Preserve readable contrast on paper backgrounds and dark CTA surfaces.
- Provide loading, empty, error, and success states for networked actions.
- Use confirmations for destructive actions (delete project/account, disconnect/remove where applicable).
- Keep auth-gated dashboard routes behind the client shell redirect/session check.
- Avoid unsupported product claims or fabricated metrics in copy.

## Content voice

- Write for developers and builders in a practical, encouraging tone.
- Prefer concrete product language: repository, code ID, branch, commit, context, workspace, connection request, saved history.
- Keep copy short and specific. Explain what an action does before the user commits to it.
- Use “Tlux” for the assistant name and “ByteBin” as the workspace/product name.

## Implementation map

- **Global layout/metadata/fonts:** `client/src/app/layout.tsx`
- **Global styles/reset/landing utilities:** `client/src/app/globals.css`
- **Route entries:** `client/src/app/**/page.tsx`, `client/src/app/**/layout.tsx`
- **Landing UI:** `client/src/features/landing/components/`
- **Landing figures/visuals:** `client/src/features/landing/figures/`, `client/src/features/landing/components/ByteBuddy.tsx`
- **Auth UI:** `client/src/features/auth/components/`, `client/src/components/layout/AuthPageShell.tsx`
- **Dashboard shell:** `client/src/features/dashboard/components/DashboardShell.tsx`, `DashboardSidebar.tsx`
- **Dashboard pages/components:** `client/src/features/dashboard/components/`
- **Git/commits/assistant features:** `client/src/features/git/components/`, `client/src/features/commits/components/`, `client/src/features/assistant/components/`
- **Docs UI:** `client/src/features/docs/components/DocsView.tsx`
- **Shared UI primitives:** `client/src/components/ui/`
- **Motion/providers:** `client/src/components/providers/PageTransition.tsx`, `client/src/components/providers/SmoothScroll.tsx`
- **Toast/state UI support:** `client/src/components/ui/ToastContainer.tsx`, `client/src/lib/store/*`
