"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, LoaderCircle } from "lucide-react";
import { archiveProperty } from "@/app/admin/properties/actions";

export function ArchivePropertyButton({propertyId}:{propertyId:string}){const [busy,startTransition]=useTransition();const [error,setError]=useState("");const router=useRouter();return <div className="flex items-center gap-3">{error&&<span role="alert" className="text-xs text-red-600">{error}</span>}<button disabled={busy} onClick={()=>{if(!window.confirm("Archive this property? It will no longer appear on the public website."))return;setError("");startTransition(async()=>{try{await archiveProperty(propertyId);router.replace("/admin/properties");router.refresh();}catch(err){setError(err instanceof Error?err.message:"Unable to archive property.");}});}} className="inline-flex items-center gap-2 rounded-full border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">{busy?<LoaderCircle size={14} className="animate-spin"/>:<Archive size={14}/>}Archive property</button></div>;}
