import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { AiChatWidget } from "@/components/site/ai-chat-widget";
import { getPublicTenant } from "@/lib/tenant";

export default async function PublicLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const tenant = await getPublicTenant();
  return <><SiteHeader tenant={tenant} /><main>{children}</main><SiteFooter tenant={tenant} /><AiChatWidget /></>;
}
