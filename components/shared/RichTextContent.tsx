"use client";
import React from "react";

// ── Helper: Inline Markdown Formatter ─────────────────────────────────────────
function formatInline(text: string): React.ReactNode[] {
  const regex = /(\[[^\]]+\]\([^\)]+\)|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  const parts = text.split(regex);
  return parts.map((part, index) => {
    if (!part) return null;
    // Link: [label](url)
    if (part.startsWith("[") && part.includes("](") && part.endsWith(")")) {
      const match = part.match(/^\[([^\]]+)\]\(([^\)]+)\)$/);
      if (match) {
        const [, label, rawUrl] = match;
        const trimmedUrl = rawUrl.trim();
        const url = /^(https?:\/\/|mailto:|\/(?!\/))/i.test(trimmedUrl)
          ? trimmedUrl
          : `https://${trimmedUrl.replace(/^\/+/, "")}`;
        return (
          <a
            key={index}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary font-medium underline hover:text-primary/80 break-all"
            onClick={(e) => e.stopPropagation()}
          >
            {label}
          </a>
        );
      }
    }
    // Bold: **text**
    if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      return (
        <strong key={index} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    // Italic: *text*
    if (part.startsWith("*") && part.endsWith("*") && part.length >= 2) {
      return (
        <em key={index} className="italic text-slate-800">
          {part.slice(1, -1)}
        </em>
      );
    }
    // Plain text
    return <span key={index}>{part}</span>;
  });
}

// ── Component: Rich Text Content Renderer ─────────────────────────────────────
export function RichTextContent({ text, className = "" }: { text: string; className?: string }) {
  if (!text) return null;

  const lines = text.split(/\r?\n/);
  interface Block {
    type: "p" | "h2" | "h3" | "h4" | "bullet" | "numbered";
    content?: string;
    items?: string[];
  }

  const blocks: Block[] = [];
  let currentList: { type: "bullet" | "numbered"; items: string[] } | null = null;
  let currentPara: string[] = [];

  const flushList = () => {
    if (currentList) {
      blocks.push(currentList);
      currentList = null;
    }
  };

  const flushPara = () => {
    if (currentPara.length > 0) {
      blocks.push({ type: "p", content: currentPara.join("\n") });
      currentPara = [];
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushList();
      flushPara();
      continue;
    }

    // Headings
    const headingMatch = line.match(/^(#{1,3})\s+(.*)$/);
    if (headingMatch) {
      flushList();
      flushPara();
      const level = headingMatch[1].length;
      blocks.push({
        type: level === 1 ? "h2" : level === 2 ? "h3" : "h4",
        content: headingMatch[2],
      });
      continue;
    }

    // Bullet list
    const bulletMatch = line.match(/^[\•\-\*]\s+(.*)$/);
    if (bulletMatch) {
      flushPara();
      if (!currentList || currentList.type !== "bullet") {
        flushList();
        currentList = { type: "bullet", items: [] };
      }
      currentList.items.push(bulletMatch[1]);
      continue;
    }

    // Numbered list
    const numMatch = line.match(/^\d+[\.\)]\s+(.*)$/);
    if (numMatch) {
      flushPara();
      if (!currentList || currentList.type !== "numbered") {
        flushList();
        currentList = { type: "numbered", items: [] };
      }
      currentList.items.push(numMatch[1]);
      continue;
    }

    // Paragraph
    flushList();
    currentPara.push(line);
  }

  flushList();
  flushPara();

  return (
    <div className={`space-y-1.5 text-sm ${className}`}>
      {blocks.map((block, bIdx) => {
        if (block.type === "h2") {
          return (
            <h2 key={bIdx} className="text-base font-bold text-slate-900 mt-2 first:mt-0">
              {formatInline(block.content || "")}
            </h2>
          );
        }
        if (block.type === "h3") {
          return (
            <h3 key={bIdx} className="text-sm font-bold text-slate-900 mt-1.5 first:mt-0">
              {formatInline(block.content || "")}
            </h3>
          );
        }
        if (block.type === "h4") {
          return (
            <h4
              key={bIdx}
              className="text-xs sm:text-sm font-semibold text-slate-900 mt-1 first:mt-0"
            >
              {formatInline(block.content || "")}
            </h4>
          );
        }
        if (block.type === "bullet") {
          return (
            <ul key={bIdx} className="list-disc ps-5 space-y-0.5 text-slate-700 my-1">
              {block.items?.map((item, iIdx) => (
                <li key={iIdx} className="leading-relaxed">
                  {formatInline(item)}
                </li>
              ))}
            </ul>
          );
        }
        if (block.type === "numbered") {
          return (
            <ol key={bIdx} className="list-decimal ps-5 space-y-0.5 text-slate-700 my-1">
              {block.items?.map((item, iIdx) => (
                <li key={iIdx} className="leading-relaxed">
                  {formatInline(item)}
                </li>
              ))}
            </ol>
          );
        }
        return (
          <p key={bIdx} className="text-slate-600 leading-relaxed whitespace-pre-line">
            {formatInline(block.content || "")}
          </p>
        );
      })}
    </div>
  );
}
