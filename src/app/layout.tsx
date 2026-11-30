import type { Metadata, Viewport } from "next";
import "./globals.css";
import { fontVariables } from "./fonts";
import Navbar from "@/Components/Navbar";
import Footer from "@/Components/Footer";
import { ToastProvider } from "@/Components/ui/Toast";
import { DialogProvider } from "@/Components/ui/form";
import { PwaRegister } from "@/Components/NotifyButton";
import NavProgress from "@/Components/NavProgress";
import RouterFresh from "@/Components/RouterFresh";
import { Suspense } from "react";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Red Star Liigassa · Anthoor Football League",
    template: "%s · Liigassa",
  },
  description:
    "Anthoor's own football league since 2025, organised by Red Star Thaliyil (est. 1978). Register, follow the live player auction, fixtures, standings and stats.",
  icons: {
    icon: "/Ligassalogopng.png",
    apple: "/Ligassalogopng.png",
  },
  openGraph: {
    type: "website",
    siteName: "Red Star Liigassa",
    images: ["/Ligassalogopng.png"],
  },
};

export const viewport: Viewport = {
  themeColor: "#0b0b0b",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={fontVariables}>
      <body className="min-h-screen bg-ink text-cream antialiased">
        <ToastProvider>
          <DialogProvider>
          <Suspense fallback={null}><NavProgress /></Suspense>
          <RouterFresh />
          <PwaRegister />
          <Navbar />
          <main>{children}</main>
          <Footer />
          </DialogProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
