import type { Metadata, Viewport } from "next";
import { siteOrigin } from "@/lib/seo";
import Script from "next/script";
import "./globals.css";
import { ThemeSupport } from "@/components/theme/Theme";
import { themeScript } from "@/lib/theme-script";
import { PwaSupport } from "@/components/pwa/Install";
import PrivacyControls from "@/components/legal/PrivacyControls";

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
  robots: { index: false, follow: false },
  ...(process.env.GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } } : {}),
  title: "Kanti — Your business, all together",
  icons: { icon: "/icon.svg", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable:true, title:"Kanti", statusBarStyle:"default" },
  description:
    "WhatsApp-first order, payment and fulfilment tool for small merchants."
};

export const viewport:Viewport = { width:"device-width", initialScale:1, themeColor:"#0C6B58", viewportFit:"cover" };

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Script id="kanti-theme-init" strategy="beforeInteractive">{themeScript}</Script>
        {children}
        <PrivacyControls />
        <PwaSupport />
        <ThemeSupport />
      </body>
    </html>
  );
}
