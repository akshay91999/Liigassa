import type { Metadata } from "next";

/** Big-screen copy of the auction: same content as /auction, so keep it out of search results. */
export const metadata: Metadata = { title: "Auction big screen", robots: { index: false, follow: true }, alternates: { canonical: "/auction" } };

export default function TvLayout({ children }: { children: React.ReactNode }) {
  return children;
}
