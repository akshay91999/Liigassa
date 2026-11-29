"use client";

import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, FileDown, Search, X } from "lucide-react";
import AuctionCard from "@/Components/cards/AuctionCard";
import TornTitle from "@/Components/ui/TornTitle";
import { Button } from "@/Components/ui/primitives";
import { useToast } from "@/Components/ui/Toast";
import { POSITION_THEMES } from "@/lib/positions";
import { ageFromDob } from "@/lib/validation/player";
import { downloadTablePdf } from "@/lib/pdf";
import { cardFilename, cardToPng, downloadDataUrl } from "@/lib/cardExport";
import { inr } from "@/lib/api-client";
import type { PublicPlayer } from "@/lib/serialize";
import type { PublicTeam } from "@/lib/public/data";

export default function PlayersView({ players, teams }: { players: PublicPlayer[]; teams: PublicTeam[] }) {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [pos, setPos] = useState("");
  const [place, setPlace] = useState("");
  const [status, setStatus] = useState("");
  const [team, setTeam] = useState("");
  const [open, setOpen] = useState<PublicPlayer | null>(null);
  const [busy, setBusy] = useState(false);
  const openRef = useRef<HTMLDivElement>(null);
  const teamName = (id: string | null) => teams.find((t) => t._id === id)?.name ?? null;

  const places = useMemo(() => [...new Set(players.map((p) => p.place.trim()))].sort(), [players]);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return players.filter((p) =>
      (!s || p.fullname.toLowerCase().includes(s) || p.regNo?.toLowerCase().includes(s)) &&
      (!pos || p.position === pos) && (!place || p.place.trim() === place) &&
      (!status || (status === "available" ? p.status !== "sold" : p.status === "sold")) &&
      (!team || p.teamId === team)
    );
  }, [players, q, pos, place, status, team]);

  async function pdf() {
    setBusy(true);
    try {
      await downloadTablePdf({
        title: "Liigassa player list",
        head: ["Player", "Position", "Age", "Place", "Team / price"],
        widths: [150, 85, 40, 95, 110],
        rows: list.map((p) => ({ image: p.image, cells: [`${p.fullname}\n${p.regNo ?? ""}`, p.position, String(ageFromDob(p.dob) ?? "-"), p.place, p.status === "sold" ? `${teamName(p.teamId)} · ${inr(p.soldPrice)}` : `Base ${inr(p.basePrice)}`] })),
        filename: "liigassa-players.pdf",
      });
    } catch { toast("Couldn't create the PDF. Try again.", "error"); }
    finally { setBusy(false); }
  }

  const reset = () => { setQ(""); setPos(""); setPlace(""); setStatus(""); setTeam(""); };
  const filtered = q || pos || place || status || team;

  return (
    <section className="min-h-screen px-4 pt-28 pb-20 md:px-6">
      <div className="mx-auto max-w-7xl">
        <TornTitle eyebrow={`${players.length} approved players`} title="The pool" accent="Official auction cards" />

        {/* position chips */}
        <div className="mt-10 flex flex-wrap gap-2">
          <button onClick={() => setPos("")} className={`px-4 py-2 font-cond text-sm tracking-[0.2em] uppercase ${!pos ? "bg-cream text-ink" : "bg-ink-2 text-cream/70"}`}>All</button>
          {Object.values(POSITION_THEMES).map((t) => (
            <button key={t.code} onClick={() => setPos(pos === t.label ? "" : t.label)} className="px-4 py-2 font-cond text-sm tracking-[0.2em] uppercase transition"
              style={pos === t.label ? { background: t.accent, color: "#0b0b0b" } : { background: "#141414", color: t.accent, boxShadow: `inset 0 0 0 1px ${t.accent}55` }}>
              {t.label}s · {players.filter((p) => p.position === t.label).length}
            </button>
          ))}
        </div>

        {/* filters */}
        <div className="mt-4 grid gap-2 md:grid-cols-[1fr_180px_180px_200px_auto]">
          <label className="relative">
            <Search size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-cream/40" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or reg no" className="w-full border border-white/15 bg-ink-2 py-2.5 pr-3 pl-9 text-sm outline-none focus:border-gold" />
          </label>
          <select value={place} onChange={(e) => setPlace(e.target.value)} className="border border-white/15 bg-ink-2 px-3 py-2.5 text-sm outline-none focus:border-gold" aria-label="Place">
            <option value="">All places</option>{places.map((p) => <option key={p}>{p}</option>)}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="border border-white/15 bg-ink-2 px-3 py-2.5 text-sm outline-none focus:border-gold" aria-label="Status">
            <option value="">Sold and available</option><option value="available">Available</option><option value="sold">Sold</option>
          </select>
          <select value={team} onChange={(e) => setTeam(e.target.value)} className="border border-white/15 bg-ink-2 px-3 py-2.5 text-sm outline-none focus:border-gold" aria-label="Team">
            <option value="">All teams</option>{teams.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
          </select>
          <div className="flex gap-2">
            {filtered && <button onClick={reset} className="border border-white/15 px-3 font-cond text-xs tracking-wider uppercase hover:border-white/40">Reset</button>}
            <Button variant="dark" onClick={pdf} disabled={busy || list.length === 0} className="!px-4 !py-2.5"><FileDown size={15} />{busy ? "…" : `PDF (${list.length})`}</Button>
          </div>
        </div>

        <motion.div layout className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {list.map((p) => (
              <motion.button
                layout
                key={p._id}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                whileHover={{ y: -6, rotate: -0.5 }}
                onClick={() => setOpen(p)}
                className="text-left"
                aria-label={`Open ${p.fullname}'s card`}
              >
                <AuctionCard player={p} state={p.status === "sold" ? "sold" : "approved"} soldTo={teamName(p.teamId)} animate={false} />
              </motion.button>
            ))}
          </AnimatePresence>
        </motion.div>
        {list.length === 0 && <p className="mt-10 border border-dashed border-white/15 p-10 text-center text-cream/50">{players.length ? "No players match these filters." : "Approved players will appear here."}</p>}
      </div>

      {/* lightbox */}
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/90 p-4 backdrop-blur" onClick={() => setOpen(null)} role="dialog" aria-modal>
            <motion.div initial={{ scale: 0.8, rotate: -3 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0.9, opacity: 0 }} transition={{ type: "spring", stiffness: 200, damping: 18 }} className="w-full max-w-5xl" onClick={(e) => e.stopPropagation()}>
              <AuctionCard ref={openRef} player={open} state={open.status === "sold" ? "sold" : "on_block"} soldTo={teamName(open.teamId)} />
              <div className="mt-4 flex justify-center gap-3">
                <Button variant="gold" onClick={async () => { if (openRef.current) { try { downloadDataUrl(await cardToPng(openRef.current), cardFilename(open.regNo, open.fullname)); } catch { toast("Couldn't create the image", "error"); } } }}><Download size={16} />Download card</Button>
                <Button href={`/players/${open._id}`} variant="dark">Full profile</Button>
                <Button variant="ghost" onClick={() => setOpen(null)}><X size={16} />Close</Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
