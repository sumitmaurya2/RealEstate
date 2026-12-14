"use client";

import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";
import { Bot, ChevronDown, ExternalLink, LoaderCircle, MessageCircle, Send, ShieldCheck, X } from "lucide-react";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  properties?: PropertyCard[];
};

type PropertyCard = {
  id: string;
  title: string;
  description?: string | null;
  price: number | string | null;
  currency: string;
  listing_type: string;
  property_type: string;
  location: string;
  area: number | null;
  area_unit: string;
  bedrooms: number | null;
  bathrooms: number | null;
  floors?: number | null;
  furnishing?: string | null;
  parking_spaces?: number | null;
  availability?: string | null;
  image_url: string | null;
  url: string;
  match_type?: "exact" | "approximate";
};

type AssistantConfig = {
  enabled: boolean;
  ready?: boolean;
  assistantName?: string;
  welcomeMessage?: string;
  humanHandoverEnabled?: boolean;
  conversationId?: string | null;
  humanHandover?: boolean;
  messages?: Array<{ role: "user" | "assistant"; content: string }>;
};

function formatPrice(price: number | string | null, currency: string) {
  if (price === null || price === undefined || price === "") return "Price on request";
  const numeric = Number(price);
  if (!Number.isFinite(numeric)) return String(price);
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(numeric);
  } catch {
    return `${currency} ${numeric.toLocaleString("en-IN")}`;
  }
}

export function AiChatWidget() {
  const [config, setConfig] = useState<AssistantConfig | null>(null);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [contactConsent, setContactConsent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/ai/chat", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("The assistant is not available right now.");
        return response.json() as Promise<AssistantConfig>;
      })
      .then((data) => {
        if (cancelled) return;
        setConfig(data);
        setConversationId(data.conversationId || null);
        if (data.messages?.length) setMessages(data.messages);
      })
      .catch(() => { if (!cancelled) setConfig({ enabled: false }); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (open) {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open, messages, sending]);

  async function sendMessage(event?: FormEvent) {
    event?.preventDefault();
    const text = message.trim();
    if (!text || sending || !config?.ready) return;
    const outgoing: ChatMessage = { role: "user", content: text };
    setMessages((current) => [...current, outgoing]);
    setMessage("");
    setSending(true);
    setError("");
    const consentForThisMessage = contactConsent;
    setContactConsent(false);
    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          conversationId,
          clientMessageId: crypto.randomUUID(),
          message: text,
          contactConsent: consentForThisMessage,
        }),
      });
      const data = await response.json() as { error?: string; reply?: string; conversationId?: string; properties?: PropertyCard[]; humanHandover?: boolean };
      if (!response.ok) throw new Error(data.error || "The message could not be sent.");
      setConversationId(data.conversationId || conversationId);
      setMessages((current) => [...current, {
        role: "assistant",
        content: data.reply || "I couldn't prepare a response.",
        properties: data.properties || [],
      }]);
      if (data.humanHandover) setConfig((current) => current ? { ...current, humanHandover: true } : current);
    } catch (sendError) {
      const errorMessage = sendError instanceof Error ? sendError.message : "The message could not be sent.";
      setMessages((current) => [...current, { role: "assistant", content: errorMessage }]);
      setError(errorMessage);
    } finally {
      setSending(false);
    }
  }

  function onInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendMessage();
    }
  }

  if (!config?.enabled) return null;

  return (
    <div className="fixed bottom-5 right-5 z-[70] flex flex-col items-end gap-3 sm:bottom-7 sm:right-7">
      {open && <section aria-label="AI property assistant" className="flex h-[min(690px,calc(100dvh-115px))] w-[min(420px,calc(100vw-28px))] flex-col overflow-hidden rounded-[26px] border border-line bg-white shadow-[0_22px_70px_rgba(20,31,26,.22)]">
        <header className="flex items-center justify-between gap-3 bg-ink px-5 py-4 text-white">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-gold text-ink"><Bot size={20}/></span>
            <div className="min-w-0"><p className="truncate text-sm font-semibold">{config.assistantName || "Property Assistant"}</p><p className="mt-0.5 text-[11px] text-white/65">{config.humanHandover ? "Human assistance requested" : "Here to help you explore"}</p></div>
          </div>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close chat" className="rounded-full p-2 text-white/70 transition hover:bg-white/10 hover:text-white"><X size={18}/></button>
        </header>
        <div ref={scrollRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-[#fbfaf7] px-4 py-5" aria-live="polite">
          {messages.length === 0 && <div className="max-w-[88%] rounded-2xl rounded-tl-sm border border-line bg-white px-4 py-3 text-sm leading-6 text-ink shadow-sm">{config.welcomeMessage || "Hello! What kind of property are you looking for?"}</div>}
          {messages.map((item, index) => <div key={`${index}-${item.role}`} className={`flex ${item.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[90%] ${item.role === "user" ? "rounded-2xl rounded-tr-sm bg-ink px-4 py-3 text-white" : "w-full rounded-2xl rounded-tl-sm border border-line bg-white px-4 py-3 text-ink shadow-sm"}`}>
              <p className="whitespace-pre-wrap text-sm leading-6">{item.content}</p>
              {item.properties?.length ? <div className="mt-3 grid gap-3">{item.properties.map((property) => <article key={property.id} className="overflow-hidden rounded-xl border border-line bg-white text-ink">
                {property.image_url && <img src={property.image_url} alt={property.title} className="h-32 w-full object-cover" loading="lazy"/>}
                <div className="p-3"><p className="line-clamp-2 text-sm font-semibold">{property.title}</p><span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${property.match_type === "approximate" ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-700"}`}>{property.match_type === "approximate" ? "Broader match" : "Matches filters"}</span><p className="mt-1 text-sm font-bold text-[#8a682b]">{formatPrice(property.price, property.currency)}</p><p className="mt-1 text-xs leading-5 text-muted">{property.location}</p><p className="mt-1 text-[11px] text-muted">{[property.bedrooms != null ? `${property.bedrooms} bed` : null, property.bathrooms != null ? `${property.bathrooms} bath` : null, property.area ? `${property.area} ${property.area_unit}` : null, property.floors != null ? `${property.floors} floors` : null, property.parking_spaces != null ? `${property.parking_spaces} parking` : null, property.furnishing && property.furnishing !== "not_applicable" ? property.furnishing.replaceAll("_", " ") : null].filter(Boolean).join(" · ")}</p>{property.description && <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted">{property.description}</p>}{property.availability && <p className="mt-2 text-[10px] font-semibold text-muted">{property.availability}</p>}<a href={property.url} className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-ink underline decoration-gold underline-offset-4">View property <ExternalLink size={12}/></a></div>
              </article>)}</div> : null}
            </div>
          </div>)}
          {sending && <div className="flex items-center gap-2 text-xs text-muted"><LoaderCircle size={14} className="animate-spin"/>Preparing a response…</div>}
          {!config.ready && <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">The assistant is being configured. Please use the business contact details for assistance.</div>}
        </div>
        <form onSubmit={sendMessage} className="border-t border-line bg-white p-3">
          <label className="mb-2 flex cursor-pointer items-start gap-2 px-1 text-[11px] leading-4 text-muted">
            <input type="checkbox" checked={contactConsent} onChange={(event) => setContactConsent(event.target.checked)} className="mt-0.5 size-3.5 accent-[#8a682b]"/>
            <span>I agree to be contacted by this business about my enquiry. Only check this when you want the team to follow up.</span>
          </label>
          <div className="flex items-center gap-2 rounded-2xl border border-line bg-[#fbfaf7] p-1.5 pl-3 focus-within:border-[#b18a49]">
            <input ref={inputRef} value={message} onChange={(event) => setMessage(event.target.value)} onKeyDown={onInputKeyDown} disabled={!config.ready || sending} placeholder={config.ready ? "Ask about properties…" : "Assistant not configured"} maxLength={4000} className="min-w-0 flex-1 bg-transparent py-2 text-sm text-ink outline-none placeholder:text-muted" aria-label="Your message"/>
            <button type="submit" disabled={!message.trim() || !config.ready || sending} aria-label="Send message" className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-ink text-white transition hover:bg-[#37463e] disabled:cursor-not-allowed disabled:opacity-40"><Send size={16}/></button>
          </div>
          <div className="mt-2 flex items-start justify-center gap-1.5 text-[10px] leading-4 text-muted"><ShieldCheck size={11} className="mt-0.5 shrink-0"/><span>Messages are processed by an AI service. Don't share passwords, payment details or sensitive information. Property facts come from published business listings.</span></div>
        </form>
      </section>}
      <button type="button" onClick={() => setOpen((value) => !value)} aria-label={open ? "Close property assistant" : "Open property assistant"} className="flex items-center gap-2 rounded-full bg-ink px-5 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-[#37463e]">
        {open ? <ChevronDown size={18}/> : <MessageCircle size={18}/>} {open ? "Close" : "Ask our assistant"}
        {!open && <span className="flex size-2 rounded-full bg-emerald-400"/>}
      </button>
    </div>
  );
}
