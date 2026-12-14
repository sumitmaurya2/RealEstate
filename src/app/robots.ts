import type { MetadataRoute } from "next";
import { getCurrentSiteUrl } from "@/lib/site-url";

export default async function robots():Promise<MetadataRoute.Robots>{
  const base=await getCurrentSiteUrl();
  return {rules:{userAgent:"*",allow:"/",disallow:["/admin","/auth"]},sitemap:`${base}/sitemap.xml`};
}
