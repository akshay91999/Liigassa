"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { Eye, Radio, Pause, Trophy } from "lucide-react";
import AuctionCard from "@/Components/cards/AuctionCard";
import { CrestWatermark } from "@/Components/ui/Brand";
import { LiveDot } from "@/Components/ui/primitives";
import { secondsLeft, useTicker, type Snapshot, type SoldFlash } from "@/hooks/useAuction";
import { themeFor } from "@/lib/positions";
import { inr } from "@/lib/api-client";

type Team = Snapshot["teams"][number];

function TeamCrest({ team, size = 40 }: { team?: Team; size?: number }) {
  if (!team) return <div style={{ width: size, height: size }} className="rounded-full bg-white/10" />;
  return <Image src={team.crest} alt="" width={size} height={size} className="object-contain" style={{ width: size, height: size }} unoptimized={team.crest.startsWith("http")} />;
}

function BidAmount({ value }: { value: number | null }) {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.p
        key={value ?? "none"}
        initial={{ y: 30, opacity: 0, scale: 1.15 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: -30, opacity: 0 }}
        transition={{ type: "spring", stiffness: 400, damping: 22 }}
        className="font-display text-6xl leading-none text-gold tabular-nums md:text-7xl"
      >
        {value == null ? "—" : inr(value)}
      </motion.p>
    </AnimatePresence>
  );
}

function Timer({ snap, serverNow }: { snap: Snapshot; serverNow: () => number }) {
  const now = useTicker(serverNow, 200);
  const left = secondsLeft(snap, now);
  const total = snap.bidTimerSec;
  const pct = left == null ? 0 : Math.min(100, (left / total) * 100);
  const danger = left != null && left <= 5 && snap.status === "live";
  return (
    <div>
      <div className="flex items-end justify-between">
        <span className="font-cond text-[11px] tracking-[0.3em] text-muted uppercase">{snap.status === "paused" ? "Paused" : "Time left"}</span>
        <motion.span
          animate={danger ? { scale: [1, 1.15, 1] } : { scale: 1 }}
          transition={{ duration: 0.5, repeat: danger ? Infinity : 0 }}
          className={`font-display text-4xl tabular-nums ${danger ? "text-[#ff4d63]" : "text-cream"}`}
        >
          {left == null ? "--" : `0:${String(left).padStart(2, "0")}`}
        </motion.span>
      </div>
      <div className="mt-2 h-2 overflow-hidden bg-white/10">
        <div className={`h-full transition-[width] duration-200 ease-linear ${danger ? "bg-[#ff4d63]" : "bg-gradient-to-r from-gold to-crimson"}`} style={{ width: `${pct}%` }} />
      </div>
      {snap.antiSnipeSec > 0 && <p className="mt-1 text-[11px] text-cream/40">Bids in the last {snap.antiSnipeSec}s reset the clock to {snap.antiSnipeSec}s</p>}
    </div>
  );
}

function SoldOverlay({ flash, teams }: { flash: SoldFlash | null; teams: Map<string, Team> }) {
  const fired = useRef<number | null>(null);
  const [dismissedKey, setDismissedKey] = useState<number | null>(null);
  useEffect(() => {
    if (!flash) return;
    const id = setTimeout(() => setDismissedKey(flash.key), 4500);
    return () => clearTimeout(id);
  }, [flash]);
  useEffect(() => {
    if (!flash || flash.kind !== "sold" || fired.current === flash.key) return;
    fired.current = flash.key;
    import("canvas-confetti").then(({ default: confetti }) => {
      const colors = ["#e9b949", "#c8102e", "#fff6dc", themeFor(flash.player.position).accent];
      confetti({ particleCount: 140, spread: 90, origin: { y: 0.6 }, colors, disableForReducedMotion: true });
      setTimeout(() => confetti({ particleCount: 80, angle: 60, spread: 70, origin: { x: 0 }, colors, disableForReducedMotion: true }), 250);
      setTimeout(() => confetti({ particleCount: 80, angle: 120, spread: 70, origin: { x: 1 }, colors, disableForReducedMotion: true }), 400);
    });
  }, [flash]);

  const team = flash?.teamId ? teams.get(flash.teamId) : undefined;
  return (
    <AnimatePresence>
      {flash && dismissedKey !== flash.key && (
        <motion.div
          key={flash.key}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center bg-ink/85 p-4 backdrop-blur-sm"
        >
          <motion.div initial={{ scale: 0.7, rotate: -4 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 200, damping: 14 }} className="w-full max-w-3xl">
            <AuctionCard
              player={{ ...flash.player, soldPrice: flash.amount ?? flash.player.soldPrice }}
              state={flash.kind}
              soldTo={team?.name}
            />
          </motion.div>
          {flash.kind === "sold" && team && (
            <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.5 }} className="mt-5 flex items-center gap-4">
              <TeamCrest team={team} size={64} />
              <div>
                <p className="font-cond text-xs tracking-[0.3em] text-gold uppercase">Signed by</p>
                <p className="font-display text-3xl uppercase">{team.name}</p>
              </div>
              <p className="ml-4 font-display text-5xl text-gold">{inr(flash.amount)}</p>
            </motion.div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function AuctionStage({
  snap, serverNow, flash, viewers, mode, myTeamId, bidPanel,
}: {
  snap: Snapshot;
  serverNow: () => number;
  flash: SoldFlash | null;
  viewers: number | null;
  mode: "public" | "owner" | "tv" | "admin";
  myTeamId?: string;
  bidPanel?: ReactNode;
}) {
  const teams = useMemo(() => new Map(snap.teams.map((t) => [t._id, t])), [snap.teams]);
  const lot = snap.lot;
  const leader = lot.leadingTeamId ? teams.get(lot.leadingTeamId) : undefined;
  const big = mode === "tv";

  return (
    <div className={`relative overflow-hidden ${big ? "min-h-screen p-6" : ""}`}>
      <CrestWatermark className="absolute -right-24 -bottom-24 w-[560px] -rotate-12" opacity={0.05} />

      {/* status bar */}
      <div className="relative mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {snap.status === "live" && <LiveDot />}
          {snap.status === "paused" && <span className="inline-flex items-center gap-1.5 bg-gold px-3 py-1 font-cond text-[11px] tracking-[0.2em] text-ink"><Pause size={12} />PAUSED</span>}
          {snap.status === "setup" && <span className="inline-flex items-center gap-1.5 bg-white/10 px-3 py-1 font-cond text-[11px] tracking-[0.2em]"><Radio size={12} />STARTING SOON</span>}
          {snap.status === "ended" && <span className="inline-flex items-center gap-1.5 bg-white/10 px-3 py-1 font-cond text-[11px] tracking-[0.2em]"><Trophy size={12} />AUCTION COMPLETE</span>}
          <span className="font-cond text-sm tracking-[0.2em] uppercase">{snap.season.name} player auction · Round {snap.round}</span>
        </div>
        <div className="flex items-center gap-3 font-cond text-[11px] tracking-[0.2em] text-cream/60 uppercase">
          <span>{snap.counts.sold} sold · {snap.counts.queue} to go</span>
          {viewers != null && <span className="inline-flex items-center gap-1"><Eye size={13} />{viewers} watching</span>}
          {mode === "public" && <span className="border border-cream/30 px-2 py-0.5">View only</span>}
        </div>
      </div>

      <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        {/* card / idle */}
        <div className="relative">
          {lot.player ? (
            <motion.div key={lot.player._id} initial={{ opacity: 0, x: -60, rotate: -2 }} animate={{ opacity: 1, x: 0, rotate: 0 }} transition={{ type: "spring", stiffness: 120, damping: 16 }}>
              <AuctionCard player={{ ...lot.player, basePrice: lot.basePrice }} state="on_block" />
            </motion.div>
          ) : (
            <div className="grid aspect-[16/9] place-items-center border border-dashed border-white/15 bg-ink-2 p-6 text-center">
              <div>
                <p className="font-dirt text-4xl text-cream/80 uppercase md:text-5xl">
                  {snap.status === "ended" ? "That's a wrap" : snap.status === "setup" ? "Auction starts soon" : "Next player coming up"}
                </p>
                <p className="mt-2 text-sm text-cream/50">
                  {snap.status === "ended" ? `${snap.counts.sold} players signed. See the squads on the Teams page.` : "Stay on this page. It updates live."}
                </p>
              </div>
            </div>
          )}
          <SoldOverlay flash={flash} teams={teams} />
        </div>

        {/* bid column */}
        <div className="flex flex-col gap-4">
          <div className="relative border border-white/10 bg-ink-2 p-5">
            <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-crimson via-gold to-crimson" />
            <p className="font-cond text-[11px] tracking-[0.3em] text-muted uppercase">{lot.currentBid == null ? "Base price" : "Current bid"}</p>
            <BidAmount value={lot.currentBid ?? lot.basePrice} />
            <div className="mt-3 flex min-h-12 items-center gap-3">
              {leader ? (
                <motion.div key={leader._id} initial={{ x: 20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="flex items-center gap-3">
                  <TeamCrest team={leader} size={44} />
                  <div>
                    <p className="font-display text-xl uppercase">{leader.name}</p>
                    <p className="font-cond text-[11px] tracking-[0.25em] text-gold uppercase">{leader._id === myTeamId ? "You're leading" : "Leading"}</p>
                  </div>
                </motion.div>
              ) : (
                <p className="text-sm text-cream/50">{lot.player ? "No bids yet" : "Waiting for the next player"}</p>
              )}
            </div>
            {lot.player && <div className="mt-4"><Timer snap={snap} serverNow={serverNow} /></div>}
          </div>

          {bidPanel}

          <div className="border border-white/10 bg-ink-2 p-4">
            <p className="mb-2 font-cond text-[11px] tracking-[0.3em] text-muted uppercase">Bid feed</p>
            <ul className="space-y-1.5">
              <AnimatePresence initial={false}>
                {snap.bids.slice(0, big ? 8 : 6).map((b, i) => {
                  const t = teams.get(b.teamId);
                  return (
                    <motion.li key={`${b.at}-${b.amount}`} layout initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1 - i * 0.12, x: 0 }} className="flex items-center gap-2 text-sm">
                      <TeamCrest team={t} size={22} />
                      <span className="flex-1 truncate">{t?.name ?? "Team"}</span>
                      <span className="font-display text-gold">{inr(b.amount)}</span>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
              {snap.bids.length === 0 && <li className="text-sm text-cream/40">Bids appear here as they come in.</li>}
            </ul>
          </div>
        </div>
      </div>

      {/* purses */}
      <div className="relative mt-6">
        <p className="mb-2 font-cond text-[11px] tracking-[0.3em] text-gold uppercase">★ Team purses</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
          {snap.teams.map((t) => {
            const pct = t.purseTotal ? (t.purseRemaining / t.purseTotal) * 100 : 0;
            const leading = t._id === lot.leadingTeamId;
            return (
              <motion.div key={t._id} layout className={`relative border p-2.5 ${leading ? "border-gold bg-gold/10" : t._id === myTeamId ? "border-crimson/70 bg-ink-2" : "border-white/10 bg-ink-2"}`}>
                <div className="flex items-center gap-2">
                  <TeamCrest team={t} size={26} />
                  <p className="truncate font-cond text-xs tracking-wider uppercase">{t.name}</p>
                </div>
                <p className="mt-1 font-display text-lg text-gold">{inr(t.purseRemaining)}</p>
                <div className="mt-1 h-1 bg-white/10"><div className="h-full bg-gold" style={{ width: `${pct}%` }} /></div>
                <p className="mt-1 text-[10px] tracking-wider text-cream/50 uppercase">{t.squadCount}/{t.squadMax} players</p>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* recent sales + up next */}
      <div className="relative mt-6 grid gap-6 lg:grid-cols-2">
        <div>
          <p className="mb-2 font-cond text-[11px] tracking-[0.3em] text-gold uppercase">★ Recently sold</p>
          <div className="grid grid-cols-2 gap-2">
            {snap.recentSales.slice(0, 4).map((s) => (
              <div key={s.player._id}>
                <AuctionCard player={{ ...s.player, soldPrice: s.amount }} state="sold" soldTo={teams.get(s.teamId)?.name} animate={false} />
              </div>
            ))}
            {snap.recentSales.length === 0 && <p className="col-span-2 text-sm text-cream/40">No sales yet.</p>}
          </div>
        </div>
        {mode !== "tv" && (
          <div>
            <p className="mb-2 font-cond text-[11px] tracking-[0.3em] text-gold uppercase">★ Up next</p>
            <div className="grid grid-cols-2 gap-2">
              {snap.upNext.slice(0, 4).map((p) => (
                <div key={p._id} className="opacity-80"><AuctionCard player={p} state="approved" animate={false} /></div>
              ))}
              {snap.upNext.length === 0 && <p className="col-span-2 text-sm text-cream/40">The queue will appear once the organisers build it.</p>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
