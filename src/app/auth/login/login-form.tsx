"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { ArrowLeft, LoaderCircle, LockKeyhole } from "lucide-react";

export function LoginForm() {
  const router=useRouter();
  const search=useSearchParams();
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(false);
  const [resetting,setResetting]=useState(false);
  const [resetNotice,setResetNotice]=useState("");

  async function submit(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();setLoading(true);setError("");
    try{
      const supabase=createClient();
      const {error:authError}=await supabase.auth.signInWithPassword({email,password});
      if(authError) throw authError;
      const requested=search.get("next")||"/admin";
      const destination=requested.startsWith("/")&&!requested.startsWith("//")?requested:"/admin";
      router.replace(destination);router.refresh();
    }catch(err){setError(err instanceof Error?err.message:"Unable to sign in. Please try again.");}
    finally{setLoading(false);}
  }

  async function sendPasswordReset(){
    setError("");setResetNotice("");
    if(!email.trim()){setError("Enter your email address to receive a password reset link.");return;}
    setResetting(true);
    try{
      const supabase=createClient();
      const redirectTo=new URL("/auth/callback",window.location.origin);
      redirectTo.searchParams.set("next","/auth/update-password");
      const {error:resetError}=await supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:redirectTo.toString()});
      if(resetError) throw resetError;
      setResetNotice("If an account exists for this email, a password reset link has been sent.");
    }catch(err){setError(err instanceof Error?err.message:"Unable to send a password reset link. Please try again.");}
    finally{setResetting(false);}
  }

  return <form onSubmit={submit} className="grid gap-5">
    {search.get("error")==="workspace_access"&&<p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">This account does not have active access to the configured business workspace.</p>}
    <label className="field-label">Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="email" className="field-input" placeholder="you@company.com"/></label>
    <label className="field-label">Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="current-password" className="field-input" placeholder="Your password"/></label>
    <button type="button" onClick={sendPasswordReset} disabled={resetting} className="-mt-3 justify-self-end text-xs font-semibold text-ink underline decoration-gold underline-offset-4 disabled:opacity-60">{resetting?"Sending reset link…":"Set or forgot password?"}</button>
    {error&&<p role="alert" className="text-sm text-red-600">{error}</p>}
    {resetNotice&&<p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{resetNotice}</p>}
    <button disabled={loading} className="mt-1 inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ink text-sm font-bold text-white hover:bg-ink/90 disabled:opacity-60">{loading?<LoaderCircle size={17} className="animate-spin"/>:<LockKeyhole size={16}/>}Sign in securely</button>
    <Link href="/" className="inline-flex items-center justify-center gap-2 text-xs font-semibold text-muted hover:text-ink"><ArrowLeft size={14}/>Back to website</Link>
  </form>;
}
