"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, LoaderCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function SignOutButton(){const [busy,setBusy]=useState(false);const router=useRouter();async function signOut(){setBusy(true);try{const supabase=createClient();const {error}=await supabase.auth.signOut();if(error)throw error;router.replace("/auth/login");router.refresh();}finally{setBusy(false);}}return <button onClick={signOut} disabled={busy} className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-xs font-semibold text-muted hover:bg-sand hover:text-ink disabled:opacity-50">{busy?<LoaderCircle size={14} className="animate-spin"/>:<LogOut size={14}/>}Sign out</button>;}
