"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Gavel, LogOut, ShieldAlert } from "lucide-react";
import AuctionStage from "@/Components/auction/AuctionStage";
import LoadingPage from "@/Components/LoadingPage";
import { LiigassaLogo } from "@/Components/ui/Brand";
import { useToast } from "@/Components/ui/Toast";
import { useAuction, useTicker, type Snapshot } from "@/hooks/useAuction";
import { api, ApiError, inr } from "@/lib/api-client";
import { BID_ERROR_TEXT, POSITION_KEYS, stepFor, validateBid, type PositionKey } from "@/lib/auction/rules";
import { themeFor } from "@/lib/positions";

function beep() {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(880, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.25);
    g.gain.setValueAtTime(0.2, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.3);
  } catch { /* audio not allowed yet */ }
}

function BidPanel({ snap, teamId, serverNow, onBid }: { snap: Snapshot; teamId: string; serverNow: () => number; onBid: (amount: number) => Promise<void> }) {
  const now = useTicker(serverNow, 500);
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const team = snap.teams.find((t) => t._id === teamId);
  const lot = snap.lot;
  const minNext = lot.minNextBid ?? 0;
  const step = stepFor(lot.currentBid ?? lot.basePrice ?? 0, snap.increments);

  const check = (amount: number) => {
    if (!team || !lot.player) return "no_player" as const;
    return validateBid({
      lot: {
        status: snap.status, playerId: lot.player._id, playerPosition: lot.player.position as PositionKey,
        basePrice: lot.basePrice ?? 0, currentBid: lot.currentBid, currentBidTeamId: lot.leadingTeamId,
        endsAtMs: lot.endsAt ? new Date(lot.endsAt).getTime() : null,
      },
      // The server already folded the squad reserve into maxBid, so treat maxBid as the
      // spendable purse with no further reserve (squadMin 0). The server re-checks everything.
      team: { ...team, id: team._id, purseRemaining: team.maxBid, squadMin: 0 },
      amount, increments: snap.increments, minBase: 0, nowMs: now,
    });
  };

  const options = [minNext, minNext + step, minNext + step * 3];
  const blocked = check(minNext);

  async function bid(amount: number) {
    setBusy(true);
    try { await onBid(amount); setCustom(""); } finally { setBusy(false); }
  }

  if (!team) return <p className="border border-crimson/50 bg-crimson/10 p-4 text-sm">Your account isn&apos;t linked to a team yet. Ask the organisers.</p>;

  return (
    <div className="relative border-2 border-crimson bg-ink-2 p-5">
      <div className="flex items-center justify-between">
        <p className="font-cond text-[11px] tracking-[0.3em] text-crimson uppercase">★ Your paddle · {team.name}</p>
        <p className="font-cond text-[11px] tracking-[0.2em] text-cream/60 uppercase">Can bid up to <span className="text-gold">{inr(team.maxBid)}</span></p>
      </div>

      {lot.player ? (
        <>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {options.map((amt, i) => {
              const err = check(amt);
              return (
                <motion.button
                  key={i}
                  whileTap={{ scale: 0.94 }}
                  disabled={busy || !!err}
                  onClick={() => bid(amt)}
                  className={`py-4 font-display text-lg tracking-wide transition disabled:cursor-not-allowed disabled:opacity-35 ${i === 0 ? "bg-crimson text-white shadow-[0_5px_0_#6e0717] hover:bg-[#e0213f]" : "border border-gold/60 text-gold hover:bg-gold hover:text-ink"}`}
                >
                  {inr(amt)}
                </motion.button>
              );
            })}
          </div>
          <form
            className="mt-2 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const n = Number(custom);
              if (!n) return;
              bid(n);
            }}
          >
            <input type="number" inputMode="numeric" min={minNext} step={step} value={custom} onChange={(e) => setCustom(e.target.value)} placeholder={`Custom (min ${inr(minNext)})`} className="flex-1 border border-white/15 bg-ink px-3 py-2 text-sm outline-none focus:border-gold" />
            <button disabled={busy || !custom} className="bg-gold px-4 font-display text-sm tracking-wider text-ink uppercase disabled:opacity-40"><Gavel size={14} className="inline" /> Bid</button>
          </form>
          {blocked && blocked !== "already_leading" && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-[#ffb3be]"><ShieldAlert size={13} />{BID_ERROR_TEXT[blocked]}</p>
          )}
          {blocked === "already_leading" && <p className="mt-2 text-xs text-gold">You&apos;re the highest bidder. Hold tight.</p>}
        </>
      ) : (
        <p className="mt-3 text-sm text-cream/60">Waiting for the next player…</p>
      )}

      {/* squad meter */}
      <div className="mt-4 grid grid-cols-4 gap-2 border-t border-white/10 pt-3">
        {POSITION_KEYS.map((p) => {
          const t = themeFor(p);
          const have = team.positionCounts[p];
          const lim = team.positionLimits[p];
          const short = have < lim.min;
          return (
            <div key={p} className="text-center">
              <p className="font-display text-lg" style={{ color: t.accent }}>{t.code}</p>
              <p className={`text-sm ${short ? "text-[#ffb3be]" : ""}`}>{have}<span className="text-cream/40">/{lim.max}</span></p>
              <p className="text-[10px] text-cream/40 uppercase">min {lim.min}</p>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-center text-[11px] text-cream/50">Squad {team.squadCount}/{team.squadMax} · purse {inr(team.purseRemaining)}</p>
    </div>
  );
}

export default function OwnerRoom({ name, teamId }: { name: string; teamId: string | null }) {
  const { snap, viewers, flash, serverNow, refresh } = useAuction();
  const toast = useToast();
  const router = useRouter();
  const wasLeading = useRef(false);

  // Outbid alert
  const leading = snap?.lot.leadingTeamId === teamId && !!teamId;
  useEffect(() => {
    if (wasLeading.current && !leading && snap?.lot.player && snap.lot.leadingTeamId) {
      toast(`Outbid! ${snap.teams.find((t) => t._id === snap.lot.leadingTeamId)?.name ?? "Another team"} bid ${inr(snap.lot.currentBid)}`, "error");
      beep();
      navigator.vibrate?.(200);
    }
    wasLeading.current = leading;
  }, [leading, snap, toast]);

  const myTeam = useMemo(() => snap?.teams.find((t) => t._id === teamId), [snap, teamId]);

  async function onBid(amount: number) {
    try {
      await api("/api/auction/bid", { body: { amount } });
      refresh();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Bid failed", "error");
      refresh();
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  }

  if (!snap) return <LoadingPage message="Joining auction" />;

  return (
    <div className="min-h-screen bg-ink">
      <header className="flex items-center justify-between border-b border-white/10 bg-ink-2 px-4 py-3">
        <Link href="/"><LiigassaLogo className="h-9 w-auto" /></Link>
        <div className="flex items-center gap-4 font-cond text-xs tracking-[0.2em] uppercase">
          <span className="hidden text-cream/60 sm:inline">{name}{myTeam ? ` · ${myTeam.name}` : ""}</span>
          <button onClick={logout} className="inline-flex items-center gap-1 text-cream/60 hover:text-crimson"><LogOut size={13} />Sign out</button>
        </div>
      </header>
      <div className="mx-auto max-w-7xl p-4 md:p-6">
        <AuctionStage
          snap={snap}
          serverNow={serverNow}
          flash={flash}
          viewers={viewers}
          mode="owner"
          myTeamId={teamId ?? undefined}
          bidPanel={teamId ? <BidPanel snap={snap} teamId={teamId} serverNow={serverNow} onBid={onBid} /> : null}
        />
      </div>
    </div>
  );
}
