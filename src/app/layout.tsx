import type { Metadata, Viewport } from "next";
import "./globals.css";
import { fontVariables } from "./fonts";
import Navbar from "@/Components/Navbar";
import Footer from "@/Components/Footer";
import { ToastProvider } from "@/Components/ui/Toast";
import { DialogProvider } from "@/Components/ui/dialog";
import { PwaRegister } from "@/Components/NotifyButton";
import NavProgress from "@/Components/NavProgress";
import RouterFresh from "@/Components/RouterFresh";
import { Suspense } from "react";

import JsonLd from "@/Components/JsonLd";
import { IS_INDEXABLE, ORGANISER, SITE_NAME, SITE_URL, abs } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Red Star Liigassa · Anthoor Football League",
    template: "%s · Liigassa",
  },
  description:
    "Anthoor's own football league since 2025, organised by Red Star Thaliyil (est. 1978). Register, follow the live player auction, fixtures, standings and stats.",
  applicationName: SITE_NAME,
  keywords: [
    "Liigassa", "Red Star Liigassa", "Red Star Thaliyil", "Anthoor", "Anthoor Football League",
    "Thaliyil", "Kerala football", "local football league", "football player auction", "Liigassa Season 3",
  ],
  authors: [{ name: ORGANISER }],
  creator: ORGANISER,
  publisher: ORGANISER,
  category: "sports",
  formatDetection: { telephone: false, email: false, address: false },
  robots: IS_INDEXABLE
    ? { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } }
    : { index: false, follow: false },
  // Google Search Console → "HTML tag" method: put only the content="…" value in this variable.
  verification: process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : undefined,
  icons: {
    icon: "/Ligassalogopng.png",
    apple: "/Ligassalogopng.png",
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_IN",
  },
  twitter: { card: "summary_large_image" },
};

/** Who we are, for Google: the league, its organiser and the website (sitewide). */
const ORG_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SportsOrganization",
      "@id": `${SITE_URL}/#league`,
      name: SITE_NAME,
      alternateName: ["Liigassa", "Anthoor Football League"],
      url: SITE_URL,
      logo: abs("/Ligassalogopng.png"),
      sport: "Football",
      foundingDate: "2025",
      description: "Anthoor's own football league since 2025, organised by Red Star Thaliyil.",
      location: { "@type": "Place", name: "Anthoor", address: { "@type": "PostalAddress", addressLocality: "Anthoor", addressRegion: "Kerala", addressCountry: "IN" } },
      parentOrganization: { "@type": "SportsOrganization", name: ORGANISER, foundingDate: "1978" },
    },
    { "@type": "WebSite", "@id": `${SITE_URL}/#website`, url: SITE_URL, name: SITE_NAME, inLanguage: "en-IN", publisher: { "@id": `${SITE_URL}/#league` } },
  ],
};

export const viewport: Viewport = {
  themeColor: "#0b0b0b",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={fontVariables}>
      <body className="min-h-screen bg-ink text-cream antialiased">
        <JsonLd data={ORG_LD} />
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
