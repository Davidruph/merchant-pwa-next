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

  robots: {
    index: true,
    follow: true
  },

  // ...(process.env.GOOGLE_SITE_VERIFICATION
  //   ? {
  //       verification: {
  //         google: process.env.GOOGLE_SITE_VERIFICATION
  //       }
  //     }
  //   : {}),

  title: "Kanti — Your business, all together",

  description:
    "WhatsApp-first order, payment and fulfilment tool for small merchants.",

  icons: {
    icon: "/icon.svg",
    apple: "/icons/apple-touch-icon.png"
  },

  appleWebApp: {
    capable: true,
    title: "Kanti",
    statusBarStyle: "default"
  },

  openGraph: {
    title: "Kanti — Your business, all together",
    description:
      "Manage your orders, customers, payments and deliveries in one place.",
    url: "/",
    siteName: "Kanti",
    type: "website",
    locale: "en_NG",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Kanti — Your business, all together"
      }
    ]
  },

  twitter: {
    card: "summary_large_image",
    title: "Kanti — Your business, all together",
    description:
      "Manage your orders, customers, payments and deliveries in one place.",
    images: ["/og-image.png"]
  }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0C6B58",
  viewportFit: "cover"
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Script id="kanti-theme-init" strategy="beforeInteractive">
          {themeScript}
        </Script>

        {children}

        <PrivacyControls />
        <PwaSupport />
        <ThemeSupport />
      </body>
    </html>
  );
}
