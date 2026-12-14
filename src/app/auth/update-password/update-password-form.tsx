"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function UpdatePasswordForm() {
  const [sessionReady, setSessionReady] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    createClient().auth.getUser()
      .then(({ data, error: authError }) => {
        if (cancelled) return;
        if (authError) throw authError;
        setHasSession(Boolean(data.user));
      })
      .catch((authError: unknown) => {
        if (!cancelled) setError(authError instanceof Error ? authError.message : "The password link could not be verified.");
      })
      .finally(() => {
        if (!cancelled) setSessionReady(true);
      });
    return () => { cancelled = true; };
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Use a password with at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setSaving(true);
    try {
      const { error: updateError } = await createClient().auth.updateUser({ password });
      if (updateError) throw updateError;
      setSuccess(true);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not update your password. Request a new link and try again.");
    } finally {
      setSaving(false);
    }
  }

  if (!sessionReady) return <p className="text-sm text-muted">Checking your password link…</p>;
  if (success) return <div><p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">Password updated. You can now sign in.</p><Link href="/auth/login" className="mt-5 inline-flex font-semibold text-ink underline decoration-gold underline-offset-4">Go to sign in</Link></div>;
  if (!hasSession) return <div><p role="alert" className="text-sm leading-6 text-red-700">{error || "This password link is invalid or expired."}</p><Link href="/auth/login" className="mt-5 inline-flex font-semibold text-ink underline decoration-gold underline-offset-4">Request another link</Link></div>;

  return (
    <form onSubmit={submit} className="grid gap-5">
      <label className="field-label">New password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} autoComplete="new-password" className="field-input" /></label>
      <label className="field-label">Confirm new password<input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required minLength={8} autoComplete="new-password" className="field-input" /></label>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <button disabled={saving} className="inline-flex h-12 items-center justify-center rounded-full bg-ink text-sm font-bold text-white hover:bg-ink/90 disabled:opacity-60">{saving ? "Saving password…" : "Save password"}</button>
    </form>
  );
}
