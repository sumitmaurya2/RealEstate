import type { Metadata } from "next";
import { getCurrentSiteUrl } from "@/lib/site-url";
import { getPublicTenant } from "@/lib/tenant";

export async function buildMetadata(title: string, description: string): Promise<Metadata> {
  const tenant = await getPublicTenant();
  const siteTitle = tenant?.name || "Real Estate";
  const seoTitle = typeof tenant?.seo_settings?.title === "string" ? tenant.seo_settings.title : siteTitle;
  const seoDescription = typeof tenant?.seo_settings?.description === "string" ? tenant.seo_settings.description : description;
  return {
    title: `${title} | ${seoTitle}`,
    description: seoDescription,
    metadataBase: new URL(await getCurrentSiteUrl()),
    openGraph: { title: `${title} | ${siteTitle}`, description, type: "website", siteName: siteTitle },
  };
}
