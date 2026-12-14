import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "ElvoraGo Real Estate Platform", template: "%s | ElvoraGo" },
  description: "A modern real estate website and property management platform.",
  applicationName: "ElvoraGo Real Estate",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#14251f" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
