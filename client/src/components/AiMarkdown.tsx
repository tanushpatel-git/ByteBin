"use client";

import { useMemo } from "react";

type Block =
  | { type: "h"; level: number; text: string }
  | { type: "p"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "code"; lang: string; text: string }
  | { type: "hr" };

function parseBlocks(input: string): Block[] {
  const lines = input.split("\n");
  const blocks: Block[] = [];
  let i = 0;
  let para: string[] = [];

  const flushPara = () => {
    if (para.length) {
      blocks.push({ type: "p", text: para.join(" ").trim() });
      para = [];
    }
  };

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.startsWith("```")) {
      flushPara();
      const lang = trimmed.slice(3).trim();
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        code.push(lines[i]);
        i++;
      }
      i++;
      blocks.push({ type: "code", lang, text: code.join("\n") });
      continue;
    }

    if (trimmed === "") {
      flushPara();
      i++;
      continue;
    }

    if (/^#{1,4}\s/.test(trimmed)) {
      flushPara();
      const level = trimmed.match(/^#+/)![0].length;
      blocks.push({ type: "h", level, text: trimmed.replace(/^#+\s*/, "") });
      i++;
      continue;
    }

    if (trimmed === "---" || trimmed === "***") {
      flushPara();
      blocks.push({ type: "hr" });
      i++;
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      flushPara();
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i++;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      flushPara();
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    para.push(trimmed);
    i++;
  }
  flushPara();
  return blocks;
}

function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    const token = match[0];
    if (token.startsWith("**")) {
      parts.push(<strong key={key++}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("`")) {
      parts.push(
        <code key={key++} className="rounded bg-[#eef1e4] px-1 py-0.5 font-mono text-[10px]">
          {token.slice(1, -1)}
        </code>,
      );
    } else {
      parts.push(<em key={key++}>{token.slice(1, -1)}</em>);
    }
    last = match.index + token.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

/**
 * Heading hierarchy: deeper levels render smaller and lighter, so a document keeps a visible
 * structure (a `## Summary` reads as a section, a `#### Files` as a sub-heading) instead of
 * every heading landing at the same size.
 */
const HEADING_CLASS: Record<number, string> = {
  1: "pt-2 text-[13.5px] font-semibold tracking-[-.2px] text-[#252721] first:pt-0",
  2: "pt-2 text-[12.5px] font-semibold tracking-[-.1px] text-[#252721] first:pt-0",
  3: "pt-1 text-[11.5px] font-semibold text-[#3a3c35] first:pt-0",
  4: "pt-1 text-[10.5px] font-semibold uppercase tracking-[.45px] text-[#77796f] first:pt-0",
};

const headingClass = (level: number): string => HEADING_CLASS[level] ?? HEADING_CLASS[4];

export function AiMarkdown({ content }: { content: string }) {
  const blocks = useMemo(() => parseBlocks(content), [content]);
  return (
    <div className="space-y-2 text-[11px] leading-[1.6] text-[#33352e]">
      {blocks.map((block, idx) => {
        switch (block.type) {
          case "h":
            return (
              <p key={idx} className={headingClass(block.level)}>
                {renderInline(block.text)}
              </p>
            );
          case "p":
            return <p key={idx} className="whitespace-pre-wrap break-words">{renderInline(block.text)}</p>;
          case "ul":
            return (
              <ul key={idx} className="list-disc space-y-1 pl-4">
                {block.items.map((item, i) => (
                  <li key={i}>{renderInline(item)}</li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={idx} className="list-decimal space-y-1 pl-4">
                {block.items.map((item, i) => (
                  <li key={i}>{renderInline(item)}</li>
                ))}
              </ol>
            );
          case "code":
            return (
              <pre key={idx} className="overflow-auto rounded-md border border-[#deded1] bg-[#f6f5ec] p-2 font-mono text-[10px]">
                <code>{block.text}</code>
              </pre>
            );
          case "hr":
            return <hr key={idx} className="border-[#deded1]" />;
          default:
            return null;
        }
      })}
    </div>
  );
}
