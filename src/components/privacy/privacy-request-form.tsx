"use client";

import { useState } from "react";
import { CheckCircle2, LoaderCircle, Send } from "lucide-react";

type FormState = "idle" | "sending" | "success" | "error";

export function PrivacyRequestForm() {
  const [state, setState] = useState<FormState>("idle");
  const [error, setError] = useState("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("sending");
    setError("");
    const form = event.currentTarget;
    const formData = new FormData(form);
    const payload = {
      name: String(formData.get("name") || ""),
      email: String(formData.get("email") || ""),
      request_type: String(formData.get("request_type") || ""),
      details: String(formData.get("details") || ""),
      consent: formData.get("consent") === "on" ? "true" : "false",
      website: String(formData.get("website") || ""),
    };
    const response = await fetch("/api/privacy/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).catch(() => null);
    if (!response) {
      setState("error");
      setError("We could not connect. Please try again or contact the business directly.");
      return;
    }
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      setState("error");
      setError(result.error || "Your request could not be registered.");
      return;
    }
    setState("success");
    form.reset();
  }

  if (state === "success") {
    return <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-emerald-900"><CheckCircle2 size={24} /><h3 className="mt-3 font-semibold">Request submitted</h3><p className="mt-1 text-sm leading-6">Your request has been registered. The business may contact you to verify your identity before taking action. No data is automatically exported or deleted by submitting this form.</p><button type="button" onClick={() => setState("idle")} className="mt-4 text-sm font-semibold underline">Submit another request</button></div>;
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="field-label">Your name<input name="name" required minLength={2} maxLength={120} className="field-input" autoComplete="name" /></label>
        <label className="field-label">Email address<input name="email" type="email" required maxLength={254} className="field-input" autoComplete="email" /></label>
      </div>
      <label className="field-label">Request type<select name="request_type" required defaultValue="access" className="field-input"><option value="access">Access my information</option><option value="export">Request a copy/export</option><option value="correction">Correct my information</option><option value="deletion">Request deletion</option></select></label>
      <label className="field-label">Additional details<textarea name="details" rows={4} maxLength={3000} className="field-input resize-y" placeholder="Tell the business what information or request this relates to. Do not include passwords or payment details." /></label>
      <label className="hidden" aria-hidden="true">Leave this field empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
      <label className="flex items-start gap-3 text-xs leading-5 text-muted"><input name="consent" type="checkbox" required className="mt-0.5 size-4 accent-ink" />I confirm this request concerns my personal information and agree that the business may contact me to verify my identity before processing it.</label>
      {state === "error" && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <button disabled={state === "sending"} className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ink px-6 text-sm font-bold text-white transition hover:bg-ink/90 disabled:opacity-60">{state === "sending" ? <LoaderCircle className="animate-spin" size={17} /> : <Send size={16} />}Submit privacy request</button>
    </form>
  );
}
