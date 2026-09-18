import type { Metadata } from "next";
import "./globals.css";
import PrivacyControls from "@/components/legal/PrivacyControls";

export const metadata: Metadata = {
  title: "Kanti — Your business, all together",
  icons: { icon: "/icon.svg" },
  description:
    "WhatsApp-first order, payment and fulfilment tool for small merchants."
};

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
      </body>
    </html>
  );
}
