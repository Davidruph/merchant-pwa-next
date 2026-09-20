import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PwaSupport } from "@/components/pwa/Install";
import PrivacyControls from "@/components/legal/PrivacyControls";

export const metadata: Metadata = {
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
    <html lang="en">
      <body>
        {children}
        <PrivacyControls />
        <PwaSupport />
      </body>
    </html>
  );
}
