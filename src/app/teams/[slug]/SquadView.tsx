"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { FileDown } from "lucide-react";
import AuctionCard from "@/Components/cards/AuctionCard";
import MatchCard, { Crest } from "@/Components/league/MatchCard";
import { Button } from "@/Components/ui/primitives";
import { CrestWatermark } from "@/Components/ui/Brand";
import { POSITION_THEMES } from "@/lib/positions";
import { inr } from "@/lib/api-client";
import { downloadPlayerCardsPdf } from "@/lib/cardPdf";
import { pdfInr } from "@/lib/pdf";
import type { PublicPlayer } from "@/lib/serialize";
import type { PublicMatch, PublicTeam } from "@/lib/public/data";

export default function SquadView({ team, teams, players, matches, seasonName }: {
  team: PublicTeam; teams: Record<string, PublicTeam>; players: PublicPlayer[]; matches: PublicMatch[]; seasonName: string;
}) {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const spent = players.reduce((s, p) => s + (p.soldPrice ?? 0), 0);
  const played = matches.filter((m) => m.status === "ft");
  const record = played.reduce((r, m) => {
    const home = m.homeTeamId === team._id;
    const gf = home ? m.homeScore : m.awayScore;
    const ga = home ? m.awayScore : m.homeScore;
    return { w: r.w + (gf > ga ? 1 : 0), d: r.d + (gf === ga ? 1 : 0), l: r.l + (gf < ga ? 1 : 0) };
  }, { w: 0, d: 0, l: 0 });

  async function pdf() {
    setBusy(true);
    try {
      await downloadPlayerCardsPdf({
        players,
        teamName: () => team.name,
        title: `${team.name}`,
        eyebrow: `★ ★ ★  ${seasonName} squad · Red Star Liigassa`,
        subtitle: `${players.length} players · ${pdfInr(spent)} spent · ${pdfInr(team.purseRemaining)} purse left · W-D-L ${record.w}-${record.d}-${record.l}`,
        crest: team.crest,
        filename: `${team.slug}-squad.pdf`,
        onProgress: (d, t) => setProgress(`${d}/${t}`),
      });
    } finally { setBusy(false); setProgress(null); }
  }

  return (
    <div>
      <section className="crumple relative overflow-hidden px-4 pt-32 pb-14 md:px-6" style={{ background: `radial-gradient(120% 100% at 20% 10%, ${team.primaryColor}, #0b0b0b 75%)` }}>
        <CrestWatermark className="absolute -right-10 top-10 w-[420px] rotate-12" opacity={0.08} />
        <div className="relative mx-auto flex max-w-7xl flex-col items-start gap-6 md:flex-row md:items-center">
          <motion.div initial={{ scale: 0.5, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 140, damping: 12 }} className="drop-shadow-2xl">
            <Crest team={team} size={160} />
          </motion.div>
          <div>
            <p className="font-cond text-xs tracking-[0.35em] text-gold uppercase">★ {seasonName}</p>
            <h1 className="grid-paper torn mt-2 w-fit px-6 py-2 font-dirt text-5xl text-ink uppercase md:text-7xl">{team.name}</h1>
            <div className="mt-5 flex flex-wrap gap-6 font-cond tracking-wider uppercase">
              <div><p className="text-[11px] text-cream/60">Squad</p><p className="font-display text-3xl">{players.length}</p></div>
              <div><p className="text-[11px] text-cream/60">Spent</p><p className="font-display text-3xl text-gold">{inr(spent)}</p></div>
              <div><p className="text-[11px] text-cream/60">Purse left</p><p className="font-display text-3xl">{inr(team.purseRemaining)}</p></div>
              <div><p className="text-[11px] text-cream/60">W-D-L</p><p className="font-display text-3xl">{record.w}-{record.d}-{record.l}</p></div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 md:px-6">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="font-display text-3xl tracking-wide uppercase">Squad</h2>
          {players.length > 0 && <Button variant="dark" onClick={pdf} disabled={busy}><FileDown size={16} />{busy ? (progress ? `Cards ${progress}` : "Preparing…") : "Squad PDF"}</Button>}
        </div>
        {players.length === 0 && <p className="border border-dashed border-white/15 p-8 text-center text-cream/50">The squad is built at the player auction.</p>}
        {Object.values(POSITION_THEMES).map((pt) => {
          const list = players.filter((p) => p.position === pt.label);
          if (!list.length) return null;
          return (
            <div key={pt.code} className="mb-10">
              <p className="mb-4 flex items-center gap-3 font-cond text-sm tracking-[0.3em] uppercase" style={{ color: pt.accent }}>
                <span className="h-[2px] w-8" style={{ background: pt.accent }} />{pt.label}s · {list.length}
              </p>
              <div className="grid gap-5 md:grid-cols-2">
                {list.map((p, i) => (
                  <motion.div key={p._id} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.05 }} whileHover={{ y: -6 }}>
                    <AuctionCard player={p} state="sold" soldTo={team.name} animate={false} photo="thumb" />
                  </motion.div>
                ))}
              </div>
            </div>
          );
        })}
      </section>

      {matches.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-16 md:px-6">
          <h2 className="mb-6 font-display text-3xl tracking-wide uppercase">Matches</h2>
          <div className="grid gap-3 md:grid-cols-2">{matches.map((m) => <MatchCard key={m._id} match={m} teams={teams} />)}</div>
        </section>
      )}
    </div>
  );
}
