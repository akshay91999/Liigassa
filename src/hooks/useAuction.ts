"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AuctionSnapshot } from "@/lib/auction/engine";
import { minNextBid } from "@/lib/auction/rules";

export type Snapshot = AuctionSnapshot;

export interface SoldFlash {
  key: number;
  kind: "sold" | "unsold";
  player: NonNullable<Snapshot["lot"]["player"]>;
  teamId?: string;
  amount?: number;
}

const PUSHER_KEY = process.env.NEXT_PUBLIC_PUSHER_KEY;
const PUSHER_CLUSTER = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;

/**
 * Live auction state for every view. Uses Pusher when configured (instant),
 * and always polls as a safety net (fast when Pusher is missing).
 */
export function useAuction() {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [viewers, setViewers] = useState<number | null>(null);
  const [flash, setFlash] = useState<SoldFlash | null>(null);
  const [realtime, setRealtime] = useState(false);
  const offset = useRef(0);
  const snapRef = useRef<Snapshot | null>(null);

  const apply = useCallback((next: Snapshot) => {
    const prev = snapRef.current;
    if (prev && next.version < prev.version) return; // stale response
    // Detect the lot closing so views can play SOLD / UNSOLD animations.
    if (prev?.lot.player && prev.lot.player._id !== next.lot.player?._id) {
      const sale = next.recentSales.find((s) => s.player._id === prev.lot.player!._id);
      setFlash({
        key: Date.now(),
        kind: sale ? "sold" : "unsold",
        player: sale?.player ?? prev.lot.player,
        teamId: sale?.teamId,
        amount: sale?.amount,
      });
    }
    snapRef.current = next;
    setSnap(next);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const t0 = Date.now();
      const res = await fetch("/api/auction/state", { cache: "no-store" });
      if (!res.ok) throw new Error("Couldn't load the auction");
      const data: Snapshot = await res.json();
      const t1 = Date.now();
      offset.current = new Date(data.serverNow).getTime() - (t0 + t1) / 2;
      setError(null);
      apply(data);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [apply]);

  // polling safety net
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads server data; state is set when the response arrives
    refresh();
    const id = setInterval(refresh, realtime ? 20000 : 2500);
    const onVis = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [refresh, realtime]);

  // realtime via Pusher
  const seasonId = snap?.season.id;
  useEffect(() => {
    if (!PUSHER_KEY || !PUSHER_CLUSTER || !seasonId) return;
    let disposed = false;
    let cleanup = () => {};
    import("pusher-js").then(({ default: Pusher }) => {
      if (disposed) return;
      const pusher = new Pusher(PUSHER_KEY, { cluster: PUSHER_CLUSTER });
      const ch = pusher.subscribe(`auction-${seasonId}`);
      pusher.connection.bind("state_changed", ({ current }: { current: string }) => {
        setRealtime(current === "connected");
        if (current === "connected") refresh();
      });
      ch.bind("pusher:subscription_count", (d: { subscription_count: number }) => setViewers(d.subscription_count));
      ch.bind("sync", () => refresh());
      ch.bind("bid", (e: { version: number; playerId: string; teamId: string; amount: number; endsAt: string; at: string }) => {
        const cur = snapRef.current;
        if (!cur || e.version <= cur.version || cur.lot.player?._id !== e.playerId) {
          refresh();
          return;
        }
        const next: Snapshot = {
          ...cur,
          version: e.version,
          lot: {
            ...cur.lot,
            currentBid: e.amount,
            leadingTeamId: e.teamId,
            endsAt: e.endsAt,
            minNextBid: minNextBid({ basePrice: cur.lot.basePrice ?? 0, currentBid: e.amount }, cur.increments),
          },
          bids: [{ teamId: e.teamId, amount: e.amount, at: e.at }, ...cur.bids].slice(0, 12),
        };
        snapRef.current = next;
        setSnap(next);
      });
      cleanup = () => {
        ch.unbind_all();
        pusher.unsubscribe(`auction-${seasonId}`);
        pusher.disconnect();
      };
    });
    return () => {
      disposed = true;
      cleanup();
      setRealtime(false);
    };
  }, [seasonId, refresh]);

  const serverNow = useCallback(() => Date.now() + offset.current, []);
  return { snap, error, viewers, flash, realtime, refresh, serverNow };
}

/** Re-renders on an interval and returns the server-corrected time. */
export function useTicker(serverNow: () => number, ms = 200) {
  const [now, setNow] = useState(() => serverNow());
  useEffect(() => {
    const id = setInterval(() => setNow(serverNow()), ms);
    return () => clearInterval(id);
  }, [serverNow, ms]);
  return now;
}

/** Seconds left on the current lot (paused lots report their frozen remainder). */
export function secondsLeft(snap: Snapshot | null, now: number): number | null {
  if (!snap?.lot.player) return null;
  if (snap.status === "paused") return snap.lot.pausedRemainingMs != null ? Math.ceil(snap.lot.pausedRemainingMs / 1000) : null;
  if (!snap.lot.endsAt) return null;
  return Math.max(0, Math.ceil((new Date(snap.lot.endsAt).getTime() - now) / 1000));
}
