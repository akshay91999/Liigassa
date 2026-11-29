"use client";

import { useEffect } from "react";
import AuctionStage from "@/Components/auction/AuctionStage";
import LoadingPage from "@/Components/LoadingPage";
import { LiigassaLogo } from "@/Components/ui/Brand";
import { useAuction } from "@/hooks/useAuction";

/** Full-bleed big-screen view for the venue projector. Watch-only. */
export default function TvAuctionPage() {
  const { snap, viewers, flash, serverNow } = useAuction();

  useEffect(() => {
    document.documentElement.style.fontSize = "clamp(16px, 1.05vw, 26px)";
    return () => { document.documentElement.style.fontSize = ""; };
  }, []);

  if (!snap) return <LoadingPage message="Loading auction" />;
  return (
    <div className="grain relative min-h-screen bg-ink">
      <div className="flex items-center justify-between px-6 pt-4">
        <LiigassaLogo className="h-14 w-auto" season={snap.season.name.toUpperCase()} />
        <p className="font-cond text-sm tracking-[0.3em] text-cream/60 uppercase">Watch live · liigassa auction</p>
      </div>
      <AuctionStage snap={snap} serverNow={serverNow} flash={flash} viewers={viewers} mode="tv" />
    </div>
  );
}
