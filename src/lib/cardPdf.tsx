"use client";

import { createRoot } from "react-dom/client";
import AuctionCard from "@/Components/cards/AuctionCard";
import { cardToJpeg, settle } from "@/lib/cardExport";
import { downloadCardsPdf, pdfInr as inr } from "@/lib/pdf";
import { ageFromDob } from "@/lib/validation/player";
import type { PublicPlayer } from "@/lib/serialize";

const BATCH = 6;

/** Render each player's auction card off-screen and snapshot it as a JPEG. */
async function renderCards(players: PublicPlayer[], soldTo: (p: PublicPlayer) => string | null, onProgress?: (done: number, total: number) => void) {
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = "position:fixed;left:-20000px;top:0;width:960px;pointer-events:none;";
  document.body.appendChild(host);
  const root = createRoot(host);
  const out: string[] = [];
  try {
    for (let i = 0; i < players.length; i += BATCH) {
      const batch = players.slice(i, i + BATCH);
      await new Promise<void>((resolve) => {
        root.render(
          <div>
            {batch.map((p) => (
              <div key={p._id} data-pdf-card style={{ width: 960, marginBottom: 24 }}>
                <AuctionCard player={p} state={p.status === "sold" ? "sold" : "approved"} soldTo={soldTo(p)} animate={false} />
              </div>
            ))}
          </div>,
        );
        settle().then(resolve);
      });
      for (const el of host.querySelectorAll<HTMLElement>("[data-pdf-card] > *")) {
        out.push(await cardToJpeg(el, 1000));
        onProgress?.(out.length, players.length);
      }
    }
  } finally {
    root.unmount();
    host.remove();
  }
  return out;
}

/** Players (or a squad) as a PDF of auction cards, two per page, plus an index. */
export async function downloadPlayerCardsPdf(o: {
  players: PublicPlayer[];
  teamName: (id: string | null) => string | null;
  title: string;
  subtitle: string;
  eyebrow?: string;
  crest?: string | null;
  filename: string;
  onProgress?: (done: number, total: number) => void;
}) {
  const cards = await renderCards(o.players, (p) => o.teamName(p.teamId), o.onProgress);
  await downloadCardsPdf({
    title: o.title,
    subtitle: o.subtitle,
    eyebrow: o.eyebrow,
    crest: o.crest,
    filename: o.filename,
    indexHead: ["Player", "Reg no", "Position", "Age", "Place", "Team / price"],
    items: o.players.map((p, i) => ({
      card: cards[i],
      cells: [
        p.fullname,
        p.regNo ?? "—",
        p.position,
        String(ageFromDob(p.dob) ?? "—"),
        p.place,
        p.status === "sold" ? `${o.teamName(p.teamId) ?? "Sold"} · ${inr(p.soldPrice)}` : `Base ${inr(p.basePrice)}`,
      ],
    })),
  });
}
