"use client";

import Link from "next/link";
import { Share2, Tv } from "lucide-react";
import AuctionStage from "@/Components/auction/AuctionStage";
import LoadingPage from "@/Components/LoadingPage";
import { useAuction } from "@/hooks/useAuction";
import { useToast } from "@/Components/ui/Toast";
import NotifyButton from "@/Components/NotifyButton";

/** Public watch-only auction page. Anyone with the link can view; there are no bid controls. */
export default function PublicAuctionPage() {
  const { snap, error, viewers, flash, serverNow } = useAuction();
  const toast = useToast();

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: "Liigassa player auction · LIVE", url });
      else { await navigator.clipboard.writeText(url); toast("Link copied", "success"); }
    } catch { /* user cancelled */ }
  }

  if (!snap) return error ? <p className="px-4 pt-32 text-center text-cream/70">{error}</p> : <LoadingPage message="Loading auction" />;

  return (
    <section className="mx-auto max-w-7xl px-4 pt-24 pb-16 md:px-6">
      <div className="mb-4 flex justify-end gap-2">
        <NotifyButton />
        <button onClick={share} className="inline-flex items-center gap-1.5 border border-white/15 px-3 py-1.5 font-cond text-xs tracking-[0.2em] uppercase hover:border-gold"><Share2 size={13} />Share</button>
        <Link href="/auction/tv" className="inline-flex items-center gap-1.5 border border-white/15 px-3 py-1.5 font-cond text-xs tracking-[0.2em] uppercase hover:border-gold"><Tv size={13} />Big screen</Link>
      </div>
      <AuctionStage snap={snap} serverNow={serverNow} flash={flash} viewers={viewers} mode="public" />
    </section>
  );
}
