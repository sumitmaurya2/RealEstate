"use client";

import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ImagePlus, LoaderCircle, Star, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type PropertyImage={id:string;image_url:string;storage_path:string;alt_text:string|null;is_cover:boolean;sort_order:number};

export function PropertyImageManager({tenantId,propertyId,initialImages}:{tenantId:string;propertyId:string;initialImages:PropertyImage[]}){
  const router=useRouter();
  const [images,setImages]=useState(initialImages);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");

  async function upload(files:FileList|null){
    if(!files||files.length===0)return;
    setBusy(true);setError("");setMessage("");
    try{
      for(const file of Array.from(files)){
        const form = new FormData();
        form.append("image", file);
        const response = await fetch(`/api/admin/properties/${encodeURIComponent(propertyId)}/images`, { method: "POST", body: form });
        const result = await response.json().catch(() => ({})) as { image?: PropertyImage; error?: string };
        if (!response.ok || !result.image) throw new Error(result.error || `${file.name}: Image upload failed.`);
        setImages(current=>[...current,result.image!]);
      }
      setMessage("Images uploaded successfully.");router.refresh();
    }catch(err){setError(err instanceof Error?err.message:"Image upload failed.");}
    finally{setBusy(false);}
  }

  async function markCover(image:PropertyImage){
    setBusy(true);setError("");
    try{
      const supabase=createClient();
      const {error:clearError}=await supabase.from("property_images").update({is_cover:false}).eq("tenant_id",tenantId).eq("property_id",propertyId);
      if(clearError)throw clearError;
      const {error:setErrorResult}=await supabase.from("property_images").update({is_cover:true}).eq("id",image.id).eq("tenant_id",tenantId);
      if(setErrorResult)throw setErrorResult;
      setImages(current=>current.map(item=>({...item,is_cover:item.id===image.id})));router.refresh();
    }catch(err){setError(err instanceof Error?err.message:"Could not update the cover image.");}
    finally{setBusy(false);}
  }

  async function move(image:PropertyImage,direction:-1|1){
    const ordered=[...images].sort((a,b)=>a.sort_order-b.sort_order);
    const index=ordered.findIndex(item=>item.id===image.id);const target=index+direction;
    if(target<0||target>=ordered.length)return;
    setBusy(true);setError("");
    try{
      const current=ordered[index];const other=ordered[target];const supabase=createClient();
      const [{error:firstError},{error:secondError}]=await Promise.all([
        supabase.from("property_images").update({sort_order:other.sort_order}).eq("id",current.id).eq("tenant_id",tenantId),
        supabase.from("property_images").update({sort_order:current.sort_order}).eq("id",other.id).eq("tenant_id",tenantId),
      ]);
      if(firstError||secondError)throw firstError||secondError;
      setImages(ordered.map(item=>item.id===current.id?{...item,sort_order:other.sort_order}:item.id===other.id?{...item,sort_order:current.sort_order}:item));router.refresh();
    }catch(err){setError(err instanceof Error?err.message:"Could not reorder images.");}
    finally{setBusy(false);}
  }

  async function remove(image:PropertyImage){
    if(!window.confirm("Delete this property image? This cannot be undone."))return;
    setBusy(true);setError("");
    try{
      const supabase=createClient();
      const {error:deleteRowError}=await supabase.from("property_images").delete().eq("id",image.id).eq("tenant_id",tenantId);
      if(deleteRowError)throw deleteRowError;
      const remaining = [...images].filter(item => item.id !== image.id).sort((a,b)=>a.sort_order-b.sort_order);
      if (image.is_cover && remaining[0]) {
        const { error:coverError } = await supabase.from("property_images").update({is_cover:true})
          .eq("id",remaining[0].id).eq("tenant_id",tenantId).eq("is_cover",false);
        if (coverError) console.warn("Cover image needs manual review",coverError.message);
      }
      const {error:storageError}=await supabase.storage.from("property-media").remove([image.storage_path]);
      if(storageError)console.warn("Image record deleted, but storage cleanup needs attention",storageError.message);
      setImages(current=>current.filter(item=>item.id!==image.id).map(item=>({...item,is_cover:image.is_cover&&remaining[0]?.id===item.id?true:item.is_cover})));router.refresh();
    }catch(err){setError(err instanceof Error?err.message:"Could not delete image.");}
    finally{setBusy(false);}
  }

  return <div className="rounded-3xl border border-line bg-white p-6 sm:p-8"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-display text-xl font-semibold text-ink">Property images</h2><p className="mt-1 text-sm text-muted">Upload multiple images, choose a cover and set their order. Maximum 5 MB each.</p></div><label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-bold text-white hover:bg-ink/90">{busy?<LoaderCircle size={16} className="animate-spin"/>:<ImagePlus size={16}/>}Add images<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple disabled={busy} onChange={event=>{void upload(event.target.files);event.target.value="";}} className="sr-only"/></label></div>
    {message&&<p role="status" className="mt-4 text-sm text-emerald-700">{message}</p>}{error&&<p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
    {images.length?<div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[...images].sort((a,b)=>a.sort_order-b.sort_order).map((image,index)=><div key={image.id} className="overflow-hidden rounded-2xl border border-line"><div className="relative aspect-[1.35/1] bg-sand"><Image src={image.image_url} alt={image.alt_text||"Property image"} fill sizes="(max-width: 640px) 100vw, 33vw" className="object-cover"/><div className="absolute left-3 top-3">{image.is_cover&&<span className="rounded-full bg-gold px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-ink">Cover image</span>}</div></div><div className="flex items-center justify-between gap-2 p-3"><button disabled={busy||image.is_cover} onClick={()=>void markCover(image)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink disabled:opacity-40"><Star size={14}/>Set cover</button><div className="flex items-center gap-1"><button aria-label="Move image up" title="Move up" disabled={busy||index===0} onClick={()=>void move(image,-1)} className="rounded-lg p-2 text-muted hover:bg-sand disabled:opacity-30"><ArrowUp size={15}/></button><button aria-label="Move image down" title="Move down" disabled={busy||index===images.length-1} onClick={()=>void move(image,1)} className="rounded-lg p-2 text-muted hover:bg-sand disabled:opacity-30"><ArrowDown size={15}/></button><button aria-label="Delete image" title="Delete image" disabled={busy} onClick={()=>void remove(image)} className="rounded-lg p-2 text-red-600 hover:bg-red-50 disabled:opacity-30"><Trash2 size={15}/></button></div></div></div>)}</div>:<div className="mt-6 rounded-2xl border border-dashed border-line p-10 text-center text-sm text-muted">No images uploaded yet. Add clear property photos to help visitors understand the listing.</div>}
  </div>;
}
