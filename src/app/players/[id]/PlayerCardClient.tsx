"use client";

import { useRef } from "react";
import { Download, Share2 } from "lucide-react";
import AuctionCard from "@/Components/cards/AuctionCard";
import { Button } from "@/Components/ui/primitives";
import { useToast } from "@/Components/ui/Toast";
import { cardFilename, cardToPng, downloadDataUrl } from "@/lib/cardExport";
import type { PublicPlayer } from "@/lib/serialize";

export default function PlayerCardClient({ player, soldTo }: { player: PublicPlayer; soldTo: string | null }) {
  const ref = useRef<HTMLDivElement>(null);
  const toast = useToast();
  return (
    <>
      <AuctionCard ref={ref} player={player} state={player.status === "sold" ? "sold" : "approved"} soldTo={soldTo} />
      <div className="mt-4 flex flex-wrap gap-3">
        <Button variant="gold" onClick={async () => { if (!ref.current) return; try { downloadDataUrl(await cardToPng(ref.current), cardFilename(player.regNo, player.fullname)); } catch { toast("Couldn't create the image", "error"); } }}><Download size={16} />Download card</Button>
        <Button variant="ghost" onClick={async () => {
          const url = window.location.href;
          try {
            if (navigator.share) await navigator.share({ title: player.fullname, url });
            else { await navigator.clipboard.writeText(url); toast("Link copied", "success"); }
          } catch { /* cancelled */ }
        }}><Share2 size={16} />Share</Button>
      </div>
    </>
  );
}
