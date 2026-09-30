import { ToastProvider } from "@/components/ui/ToastProvider";
import type { Metadata, Viewport } from "next";
import { siteOrigin, socialImage, siteTitle, siteDescription } from "@/lib/seo";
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

  title: siteTitle,

  description:
    siteDescription,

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
    title: siteTitle,
    description:
      siteDescription,
    url: "/",
    siteName: "Kanti",
    type: "website",
    locale: "en_NG",
    images: [socialImage]
  },

  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description:
      siteDescription,
    images: [socialImage.url]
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

        <ToastProvider>{children}</ToastProvider>

        <PrivacyControls />
        <PwaSupport />
        <ThemeSupport />
      </body>
    </html>
  );
}
