"use client";

import { useState } from "react";
import { CheckCircle2, LoaderCircle, Send } from "lucide-react";

export function InquiryForm({ propertyId, propertyTitle }: { propertyId?: string; propertyTitle?: string }) {
  const [state, setState] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [error, setError] = useState("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("sending");
    setError("");
    const form = event.currentTarget;
    const formData = new FormData(form);
    const payload = Object.fromEntries(formData.entries());
    if (propertyId) payload.property_id = propertyId;
    const requestedVisit = formData.get("preferred_visit_at");
    if (typeof requestedVisit === "string" && requestedVisit) {
      const visitDate = new Date(requestedVisit);
      if (Number.isNaN(visitDate.getTime())) {
        setState("error");
        setError("Please choose a valid preferred visit date and time.");
        return;
      }
      payload.preferred_visit_at = visitDate.toISOString();
    }
    const response = await fetch("/api/inquiries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).catch(() => null);
    if (!response) {
      setState("error");
      setError("We could not connect. Please try again or contact the office directly.");
      return;
    }
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      setState("error");
      setError(result.error || "Your enquiry could not be sent. Please try again.");
      return;
    }
    form.reset();
    setState("success");
  }

  if (state === "success") return <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-emerald-900"><CheckCircle2 size={24} /><h3 className="mt-3 font-semibold">Enquiry received</h3><p className="mt-1 text-sm leading-6">Thank you. Your details have been securely submitted to the business.</p></div>;

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      {propertyTitle && <p className="rounded-xl bg-sand px-4 py-3 text-sm text-muted">Enquiring about <strong className="text-ink">{propertyTitle}</strong></p>}
      <input name="name" required minLength={2} maxLength={100} placeholder="Your name" className="field-input" />
      <input name="phone" required minLength={7} maxLength={25} type="tel" placeholder="Phone number" className="field-input" />
      <input name="email" type="email" maxLength={254} placeholder="Email address (optional)" className="field-input" />
      <textarea name="message" maxLength={2000} rows={4} placeholder="Tell us what you are looking for..." className="field-input resize-y" />
      {propertyId && <label className="field-label">Preferred site visit time <span className="text-xs font-normal text-muted">Optional request, subject to confirmation</span><input name="preferred_visit_at" type="datetime-local" className="field-input" /></label>}
      <label className="hidden" aria-hidden="true">Leave this field empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
      <label className="flex items-start gap-3 text-xs leading-5 text-muted"><input name="consent" type="checkbox" required className="mt-0.5 size-4 accent-ink" />I agree to be contacted about this enquiry and have read the privacy policy.</label>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <button disabled={state === "sending"} className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-gold px-6 text-sm font-bold text-ink transition hover:bg-gold-dark disabled:opacity-60">{state === "sending" ? <LoaderCircle className="animate-spin" size={17} /> : <Send size={16} />}Send enquiry</button>
      <p className="text-center text-[11px] text-muted">Your information is only used to respond to this enquiry.</p>
    </form>
  );
}
