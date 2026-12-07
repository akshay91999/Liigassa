import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Live player auction",
  description: "Watch the Red Star Liigassa player auction live: every bid, every signing, every team purse.",
  openGraph: {
    title: "Liigassa player auction · LIVE",
    description: "Watch every bid and signing live.",
  },
  alternates: { canonical: "/auction" },
};

export default function AuctionLayout({ children }: { children: React.ReactNode }) {
  return children;
}
