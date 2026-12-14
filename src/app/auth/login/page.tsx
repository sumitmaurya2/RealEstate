import { Suspense } from "react";
import Link from "next/link";
import { Building2 } from "lucide-react";
import { LoginForm } from "@/app/auth/login/login-form";
import { isSupabaseConfigured } from "@/lib/env";

export default function LoginPage(){
  return <main className="grid min-h-screen bg-sand lg:grid-cols-2">
    <div className="hidden bg-ink p-12 text-white lg:flex lg:flex-col lg:justify-between"><Link href="/" className="inline-flex items-center gap-3"><span className="flex size-11 items-center justify-center rounded-xl bg-gold text-ink"><Building2 size={22}/></span><span className="font-display text-xl font-semibold">ElvoraGo</span></Link><div className="max-w-xl"><p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Business workspace</p><h1 className="mt-5 font-display text-5xl font-semibold leading-tight">Your property business, thoughtfully organized.</h1><p className="mt-6 text-base leading-8 text-white/60">Manage listings and keep your public property website up to date.</p></div><p className="text-xs text-white/35">ElvoraGo Tech Solutions</p></div>
    <div className="flex items-center justify-center px-6 py-14"><div className="w-full max-w-md rounded-[30px] border border-line bg-white p-7 shadow-card sm:p-10"><Link href="/" className="inline-flex items-center gap-3 lg:hidden"><span className="flex size-10 items-center justify-center rounded-xl bg-ink text-gold"><Building2 size={20}/></span><span className="font-display text-lg font-semibold text-ink">ElvoraGo</span></Link><p className="mt-8 text-xs font-bold uppercase tracking-[0.2em] text-gold-dark">Welcome back</p><h2 className="mt-2 font-display text-3xl font-semibold text-ink">Sign in to continue</h2><p className="mt-3 text-sm leading-6 text-muted">Use the account invited to your business workspace.</p>
      <div className="mt-8">{isSupabaseConfigured()?<Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-sand"/>}><LoginForm/></Suspense>:<div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">Authentication is not configured yet. Add the Supabase project URL and public key to your environment, apply the database migration and create an owner account.</div>}</div>
    </div></div>
  </main>;
}
