"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, FileDown, Search, X } from "lucide-react";
import AuctionCard from "@/Components/cards/AuctionCard";
import TornTitle from "@/Components/ui/TornTitle";
import { Button } from "@/Components/ui/primitives";
import { useToast } from "@/Components/ui/Toast";
import { Input, Select } from "@/Components/ui/form";
import { POSITION_THEMES } from "@/lib/positions";
import { downloadPlayerCardsPdf } from "@/lib/cardPdf";
import { cardFilename, cardToPng, downloadDataUrl } from "@/lib/cardExport";
import type { PublicPlayer } from "@/lib/serialize";
import type { PublicTeam } from "@/lib/public/data";

/** Cards rendered per batch; more load as the visitor scrolls. */
const PAGE = 18;

export default function PlayersView({ players, teams }: { players: PublicPlayer[]; teams: PublicTeam[] }) {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [pos, setPos] = useState("");
  const [place, setPlace] = useState("");
  const [status, setStatus] = useState("");
  const [team, setTeam] = useState("");
  const [open, setOpen] = useState<PublicPlayer | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const openRef = useRef<HTMLDivElement>(null);
  const teamNames = useMemo(() => new Map(teams.map((t) => [t._id, t.name])), [teams]);
  const teamName = (id: string | null) => (id && teamNames.get(id)) || null;
  // Typing in search stays instant; the grid catches up a moment later.
  const dq = useDeferredValue(q);

  const places = useMemo(() => [...new Set(players.map((p) => p.place.trim()))].sort(), [players]);
  const list = useMemo(() => {
    const s = dq.trim().toLowerCase();
    return players.filter((p) =>
      (!s || p.fullname.toLowerCase().includes(s) || p.regNo?.toLowerCase().includes(s)) &&
      (!pos || p.position === pos) && (!place || p.place.trim() === place) &&
      (!status || (status === "available" ? p.status !== "sold" : p.status === "sold")) &&
      (!team || p.teamId === team)
    );
  }, [players, dq, pos, place, status, team]);

  // Render in batches: the first screenful immediately, the rest as the visitor scrolls.
  const filterKey = `${dq}|${pos}|${place}|${status}|${team}`;
  const [shown, setShown] = useState({ key: filterKey, n: PAGE });
  const limit = shown.key === filterKey ? shown.n : PAGE;
  const visible = list.slice(0, limit);
  const more = list.length > limit;
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !more) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setShown({ key: filterKey, n: limit + PAGE });
    }, { rootMargin: "800px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [more, limit, filterKey]);

  async function pdf() {
    setBusy(true);
    try {
      await downloadPlayerCardsPdf({
        players: list,
        teamName,
        title: filtered ? "Players (filtered)" : "The player pool",
        subtitle: `${list.length} official auction card${list.length === 1 ? "" : "s"} · ${new Date().toLocaleDateString("en-IN", { dateStyle: "medium" })}`,
        filename: `liigassa-players-${new Date().toISOString().slice(0, 10)}.pdf`,
        onProgress: (d, t) => setProgress(`${d}/${t}`),
      });
    } catch { toast("Couldn't create the PDF. Try again.", "error"); }
    finally { setBusy(false); setProgress(null); }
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
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or reg no" className="!bg-ink-2 pl-9" aria-label="Search players" />
          </label>
          <Select value={place} onValueChange={setPlace} aria-label="Place" className="!bg-ink-2" options={[{ value: "", label: "All places" }, ...places.map((p) => ({ value: p, label: p }))]} />
          <Select value={status} onValueChange={setStatus} aria-label="Status" className="!bg-ink-2" options={[{ value: "", label: "Sold and available" }, { value: "available", label: "Available" }, { value: "sold", label: "Sold" }]} />
          <Select value={team} onValueChange={setTeam} aria-label="Team" className="!bg-ink-2" options={[{ value: "", label: "All teams" }, ...teams.map((t) => ({ value: t._id, label: t.name }))]} />
          <div className="flex gap-2">
            {filtered && <button onClick={reset} className="border border-white/15 px-3 font-cond text-xs tracking-wider uppercase hover:border-white/40">Reset</button>}
            <Button variant="dark" onClick={pdf} disabled={busy || list.length === 0} className="!px-4 !py-2.5"><FileDown size={15} />{busy ? (progress ? `Cards ${progress}` : "Preparing…") : `PDF (${list.length})`}</Button>
          </div>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3" aria-busy={dq !== q}>
          {visible.map((p, i) => (
            <motion.button
              key={p._id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: Math.min(i % PAGE, 8) * 0.04 }}
              whileHover={{ y: -6, rotate: -0.5 }}
              onClick={() => setOpen(p)}
              className="cv-auto text-left"
              aria-label={`Open ${p.fullname}'s card`}
            >
              <AuctionCard player={p} state={p.status === "sold" ? "sold" : "approved"} soldTo={teamName(p.teamId)} animate={false} photo="thumb" priority={i < 3} />
            </motion.button>
          ))}
        </div>
        {more && (
          <div ref={sentinel} className="mt-8 flex justify-center">
            <Button variant="dark" onClick={() => setShown({ key: filterKey, n: limit + PAGE })}>Show more ({list.length - limit} left)</Button>
          </div>
        )}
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
