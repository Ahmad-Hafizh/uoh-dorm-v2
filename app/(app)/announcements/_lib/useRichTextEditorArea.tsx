import { useState, useRef } from "react";

export function useRichTextEditorArea({
  label,
  value,
  onChange,
  dir = "ltr",
  required = false,
  t,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  dir?: "ltr" | "rtl";
  required?: boolean;
  t: (k: string) => string;
}) {
  const [mode, setMode] = useState<"write" | "preview">("write");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const applyFormat = (type: "bold" | "italic" | "heading" | "bullet" | "numbered" | "link") => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = value.substring(start, end);
    let replacement = "";
    let cursorOffset = 0;

    switch (type) {
      case "bold":
        replacement = `**${selected || "bold text"}**`;
        cursorOffset = selected ? replacement.length : 2;
        break;
      case "italic":
        replacement = `*${selected || "italic text"}*`;
        cursorOffset = selected ? replacement.length : 1;
        break;
      case "heading":
        replacement = `\n### ${selected || "Heading"}\n`;
        cursorOffset = replacement.length;
        break;
      case "bullet":
        replacement = selected
          ? selected
              .split("\n")
              .map((l) => `• ${l}`)
              .join("\n")
          : `\n• ${selected || "List item"}\n`;
        cursorOffset = replacement.length;
        break;
      case "numbered":
        replacement = selected
          ? selected
              .split("\n")
              .map((l, i) => `${i + 1}. ${l}`)
              .join("\n")
          : `\n1. ${selected || "List item"}\n`;
        cursorOffset = replacement.length;
        break;
      case "link": {
        const url = prompt("Enter URL (e.g. https://uoh.edu.sa):") || "https://";
        replacement = `[${selected || "link text"}](${url})`;
        cursorOffset = replacement.length;
        break;
      }
    }

    const nextVal = value.substring(0, start) + replacement + value.substring(end);
    onChange(nextVal);

    setTimeout(() => {
      textarea.focus();
      const pos = start + cursorOffset;
      textarea.setSelectionRange(pos, pos);
    }, 0);
  };

  return { label, value, onChange, dir, required, t, mode, setMode, textareaRef, applyFormat };
}

export type RichTextEditorAreaState = ReturnType<typeof useRichTextEditorArea>;
