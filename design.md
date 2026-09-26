# ByteBin website design

This guide defines the current ByteBin homepage visual system and interaction patterns. The homepage is currently an editorial hero: a warm ivory canvas, oversized centered typography, restrained hand-drawn details, and a sticky header. It keeps ByteBin's identity and product story.

## Brand direction

- **Clear, capable, and maker-friendly.** Explain useful code tools in plain language.
- **Bright and capable.** Use generous light space, dark text, quiet borders, and vivid accents.
- **Product first.** Show the repo, code, and review workflow directly in interface previews.
- **Editorial hero.** Lead with oversized centered type, generous ivory space, hand-drawn details, and a single framed CTA. Keep this treatment focused on the hero so restored product sections retain their own visual hierarchy.

## Color tokens

| Token | Value | Use |
| --- | --- | --- |
| Warm canvas | `#FFFEFA` | Main page background |
| White surface | `#FFFFFF` | Feature, article, and pricing cards |
| Ink | `#10131B` | Headings, controls, and primary text |
| Muted slate | `#596274` | Supporting copy and metadata |
| Soft lime | `#D9FF84` | Labels and small highlights |
| Lavender | `#F1EFFF` | AI workspace and FAQ panels |
| Violet | `#9650F3` | AI details and pricing emphasis |
| Preview navy | `#0D111D` | Code editor preview |

Tokens and page-level styling are expressed as Tailwind utilities directly in the component markup. Global resets, the base reset, and the responsive breakpoint variants live in `Client/src/app/globals.css`.

## Typography

- Use Geist Sans for body copy and interface labels.
- Use a heavy condensed system fallback for the large uppercase display headings.
- Keep headlines short and broken into deliberate lines. Scale them responsively with `clamp()`.
- Keep paragraph measure moderate and line height generous. Use small labels sparingly for section markers and metadata.

## Page structure

The homepage is composed from focused section components in `Client/src/components/organisms/Landing/`, assembled by `Client/src/components/templates/HomeTemplate/HomeTemplate.tsx`:

1. Sticky navigation with brand lockup, account links, and a “Get started” call to action
2. Centered typographic hero with the headline “Build & Ship Code Faster Than Ever With ByteBin,” a compact developer avatar cluster, decorative details, a product-tour badge, and a framed “Start building free” call to action

The product sections that previously followed the hero have been removed pending a redesign. The header and hero must not link to section anchors until those sections return; account actions link to `/login` and `/register`.

Use centered max-width containers on a warm white background. The hero uses large, tightly stacked uppercase display type with a pale green final line, an orange AI sticker, a small robot avatar group, and restrained decorative line art. Keep the heading centered and responsive. On narrow screens, reduce the hero type size and hide nonessential doodles while keeping all content readable.

## Motion and scrolling

- Framer Motion handles the first-load hero entrance.
- Lenis provides smooth wheel and anchor scrolling while touch scrolling stays native.
- Respect `prefers-reduced-motion`: remove entrance travel and skip smooth scrolling when requested.
- Keep motion short and functional. Do not delay access to content or controls.

## Interaction and accessibility

- Use native links for section navigation, buttons for state changes, and `<details>/<summary>` for FAQ disclosure.
- Keep keyboard focus visible, controls labeled, and contrast strong on bright card surfaces.
- Keep pricing billing selection exposed through `aria-pressed`.
- Treat the code editor and code review as illustrative previews unless a control is explicitly wired to real behavior.
- Avoid unsupported customer counts, uptime figures, or performance claims. Use product facts rather than invented metrics.

## Content voice

Write for developers in a direct, encouraging voice. Describe repository exploration, code updates, AI assistance, and learning content concretely. Avoid inflated promises and filler marketing language.

## Implementation map

- Homepage composition: `Client/src/components/templates/HomeTemplate/HomeTemplate.tsx`
- Homepage sections: `Client/src/components/organisms/Landing/`
- Global reset, breakpoint variants: `Client/src/app/globals.css`
- Lenis setup: `Client/src/components/providers/SmoothScroll/SmoothScroll.tsx`
- Metadata, fonts, and global style imports: `Client/src/app/layout.tsx`
