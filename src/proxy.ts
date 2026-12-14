import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  const response = await updateSession(request);
  const path = request.nextUrl.pathname;
  if (path.startsWith("/admin") || path.startsWith("/auth") || path.startsWith("/api")) {
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
    response.headers.set("Pragma", "no-cache");
  }
  return response;
}

export const config = {
  // Public pages do not need an auth session refresh. Keep the proxy on routes
  // that perform authentication or need the private/no-store response headers.
  matcher: ["/admin/:path*", "/auth/:path*", "/api/:path*"],
};
