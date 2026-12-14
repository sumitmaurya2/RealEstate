"use client";

import { useState } from "react";
import { Copy, Check } from "lucide-react";

export function CopyContactButton({ value, label = "Copy contact" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }
  return <button type="button" onClick={copy} className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-2 text-xs font-semibold text-ink hover:bg-sand" aria-label={label}>
    {copied ? <Check size={14}/> : <Copy size={14}/>} {copied ? "Copied" : label}
  </button>;
}
