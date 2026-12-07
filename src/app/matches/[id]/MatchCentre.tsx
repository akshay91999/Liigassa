"use client";

import { readJson } from "@/lib/api-client";
import { cld } from "@/lib/img";
import { matchLabel } from "@/lib/league";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Crest } from "@/Components/league/MatchCard";
import { CrestWatermark } from "@/Components/ui/Brand";
import { LiveDot } from "@/Components/ui/primitives";
import type { PublicMatch, PublicTeam } from "@/lib/public/data";
import type { PublicPlayer } from "@/lib/serialize";

const PUSHER_KEY = process.env.NEXT_PUBLIC_PUSHER_KEY;
const PUSHER_CLUSTER = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;

const ICON: Record<string, string> = { goal: "⚽", penalty_goal: "⚽ (P)", own_goal: "⚽ (OG)", penalty_miss: "✕ pen", yellow: "🟨", red: "🟥", sub: "⇄" };

export default function MatchCentre({ initial, teams }: { initial: PublicMatch; teams: Record<string, PublicTeam> }) {
  const [match, setMatch] = useState(initial);
  const [players, setPlayers] = useState<Record<string, PublicPlayer>>({});
  const [goalFlash, setGoalFlash] = useState<string | null>(null);
  const prevScore = useRef(`${initial.homeScore}-${initial.awayScore}`);
  const live = match.status === "live" || match.status === "ht";

  const refresh = useCallback(async () => {
    const res = await fetch(`/api/matches/${initial._id}`, { cache: "no-store" });
    if (!res.ok) return;
    const d = await readJson(res);
    setMatch((m) => (d.match.version >= m.version ? d.match : m));
    setPlayers(Object.fromEntries((d.players as PublicPlayer[]).map((p) => [p._id, p])));
  }, [initial._id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads server data; state is set when the response arrives
    refresh();
    const id = setInterval(refresh, live ? (PUSHER_KEY ? 30000 : 5000) : 60000);
    return () => clearInterval(id);
  }, [refresh, live]);

  useEffect(() => {
    if (!PUSHER_KEY || !PUSHER_CLUSTER) return;
    let off = () => {};
    import("pusher-js").then(({ default: Pusher }) => {
      const p = new Pusher(PUSHER_KEY, { cluster: PUSHER_CLUSTER });
      const ch = p.subscribe(`match-${initial._id}`);
      ch.bind("sync", () => refresh());
      off = () => { ch.unbind_all(); p.disconnect(); };
    });
    return () => off();
  }, [initial._id, refresh]);

  // GOAL! animation when the score changes
  useEffect(() => {
    const s = `${match.homeScore}-${match.awayScore}`;
    if (s !== prevScore.current) {
      const lastGoal = [...match.events].reverse().find((e) => e.type.includes("goal"));
      setGoalFlash(lastGoal ? teams[lastGoal.teamId]?.name ?? "" : "");
      import("canvas-confetti").then(({ default: c }) => c({ particleCount: 120, spread: 100, colors: ["#e9b949", "#c8102e", "#fff6dc"], disableForReducedMotion: true }));
      const id = setTimeout(() => setGoalFlash(null), 3500);
      prevScore.current = s;
      return () => clearTimeout(id);
    }
  }, [match, teams]);

  const h = teams[match.homeTeamId], a = teams[match.awayTeamId];
  const name = (id: string | null) => (id ? players[id]?.fullname ?? "" : "");
  const motm = match.motmPlayerId ? players[match.motmPlayerId] : null;
  const lineups = useMemo(() => ({
    home: Object.values(players).filter((p) => p.teamId === match.homeTeamId),
    away: Object.values(players).filter((p) => p.teamId === match.awayTeamId),
  }), [players, match]);

  return (
    <div className="min-h-screen">
      <section className="relative overflow-hidden px-4 pt-28 pb-12 md:px-6" style={{ background: `linear-gradient(100deg, ${h?.primaryColor ?? "#c8102e"}55, #0b0b0b 45%, #0b0b0b 55%, ${a?.primaryColor ?? "#1d4fb8"}55)` }}>
        <CrestWatermark className="absolute left-1/2 top-10 w-[420px] -translate-x-1/2" opacity={0.05} />
        <div className="relative mx-auto max-w-5xl text-center">
          <div className="flex items-center justify-center gap-3">
            {live ? <LiveDot label={match.status === "ht" ? "HALF TIME" : "LIVE"} /> : <span className="bg-white/10 px-3 py-1 font-cond text-[11px] tracking-[0.2em] uppercase">{match.status === "ft" ? "Full time" : match.status === "postponed" ? "Postponed" : new Date(match.kickoffAt).toLocaleString("en-IN", { weekday: "long", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>}
          </div>
          <p className="mt-2 font-cond text-xs tracking-[0.3em] text-cream/60 uppercase">{matchLabel(match)}{match.venue ? ` · ${match.venue}` : ""}</p>
          <div className="mt-8 grid grid-cols-[1fr_auto_1fr] items-center gap-4">
            <div className="flex flex-col items-center gap-3"><Crest team={h} size={110} /><p className="font-display text-xl uppercase md:text-3xl">{h?.name}</p></div>
            <AnimatePresence mode="popLayout">
              <motion.p key={`${match.homeScore}-${match.awayScore}`} initial={{ scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="font-display text-7xl text-gold tabular-nums md:text-9xl">
                {match.status === "scheduled" ? "VS" : `${match.homeScore}-${match.awayScore}`}
              </motion.p>
            </AnimatePresence>
            <div className="flex flex-col items-center gap-3"><Crest team={a} size={110} /><p className="font-display text-xl uppercase md:text-3xl">{a?.name}</p></div>
          </div>
        </div>
        <AnimatePresence>
          {goalFlash !== null && (
            <motion.div initial={{ scale: 0.3, opacity: 0, rotate: -8 }} animate={{ scale: 1, opacity: 1, rotate: -3 }} exit={{ opacity: 0, scale: 1.3 }} className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center bg-ink/70">
              <p className="grid-paper torn px-10 py-3 font-dirt text-7xl text-ink md:text-9xl">GOAL!</p>
              {goalFlash && <p className="torn-alt mt-3 bg-crimson px-6 py-1 font-dirt text-2xl text-cream uppercase">{goalFlash}</p>}
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      <section className="mx-auto grid max-w-5xl gap-8 px-4 py-10 md:grid-cols-[1.3fr_1fr] md:px-6">
        <div>
          <h2 className="mb-4 font-display text-2xl tracking-wide uppercase">Timeline</h2>
          {match.events.length === 0 && <p className="text-cream/50">{match.status === "scheduled" ? "Kick-off hasn't happened yet." : "No events yet."}</p>}
          <ol className="relative space-y-2 before:absolute before:top-0 before:bottom-0 before:left-1/2 before:w-px before:bg-white/10">
            <AnimatePresence initial={false}>
              {[...match.events].reverse().map((e) => {
                const home = e.teamId === match.homeTeamId;
                return (
                  <motion.li key={e._id} layout initial={{ opacity: 0, x: home ? -30 : 30 }} animate={{ opacity: 1, x: 0 }} className={`relative flex ${home ? "justify-start pr-[52%]" : "justify-end pl-[52%]"}`}>
                    <div className={`w-full border border-white/10 bg-ink-2 px-3 py-2 text-sm ${home ? "text-right" : ""}`}>
                      <span className="font-display text-gold">{e.minute}&apos;</span> <span>{ICON[e.type] ?? e.type}</span> <span className="font-medium">{name(e.playerId)}</span>
                      {e.assistPlayerId && <span className="block text-xs text-cream/50">assist {name(e.assistPlayerId)}</span>}
                      {e.note && <span className="block text-xs text-cream/50">{e.note}</span>}
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ol>
          {match.report && (
            <div className="mt-8 border-l-4 border-crimson bg-ink-2 p-5">
              <h3 className="font-cond text-sm tracking-[0.25em] text-gold uppercase">Match report</h3>
              <div className="mt-2 space-y-3 text-cream/80">{match.report.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}</div>
            </div>
          )}
        </div>
        <div className="space-y-6">
          {motm && (
            <div className="relative overflow-hidden border border-gold/40 bg-ink-2 p-4">
              <p className="font-cond text-[11px] tracking-[0.3em] text-gold uppercase">★ Player of the match</p>
              <div className="mt-2 flex items-end gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={cld(motm.image, 300)} alt="" loading="lazy" className="h-28 w-auto object-contain" />
                <p className="font-display text-2xl uppercase">{motm.fullname}</p>
              </div>
            </div>
          )}
          {(["home", "away"] as const).map((side) => (
            <div key={side} className="border border-white/10 bg-ink-2 p-4">
              <p className="mb-2 flex items-center gap-2 font-cond text-xs tracking-[0.25em] uppercase"><Crest team={side === "home" ? h : a} size={20} />{(side === "home" ? h : a)?.name} squad</p>
              <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm text-cream/80">
                {lineups[side].map((p) => <li key={p._id} className="truncate">{p.fullname} <span className="text-[10px] text-cream/40">{p.position.slice(0, 3).toUpperCase()}</span></li>)}
                {lineups[side].length === 0 && <li className="text-cream/40">TBA</li>}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
