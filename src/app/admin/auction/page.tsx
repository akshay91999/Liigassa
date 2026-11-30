"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ExternalLink, Play, Pause, SkipForward, Gavel, Undo2, Ban, Flag, Shuffle, RotateCcw, Tv } from "lucide-react";
import AuctionStage from "@/Components/auction/AuctionStage";
import { AdminHeader } from "@/Components/admin/AdminShell";
import { Checkbox, Field, Input, Panel, Select, SmallButton } from "@/Components/admin/fields";
import { useDialog } from "@/Components/ui/form";
import { Badge } from "@/Components/ui/primitives";
import { useToast } from "@/Components/ui/Toast";
import { secondsLeft, useAuction, useTicker } from "@/hooks/useAuction";
import { api, inr } from "@/lib/api-client";
import { themeFor } from "@/lib/positions";
import type { PublicPlayer } from "@/lib/serialize";

interface Pools {
  queue: PublicPlayer[];
  approvedNotQueued: PublicPlayer[];
  unsold: PublicPlayer[];
  config: { bidTimerSec: number; antiSnipeSec: number; defaultBasePrice: number; increments: { upTo: number; step: number }[] };
}

function PlayerRow({ p, children }: { p: PublicPlayer; children?: React.ReactNode }) {
  const t = themeFor(p.position);
  return (
    <li className="flex items-center gap-2 py-1.5 text-sm">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={p.image} alt="" className="h-8 w-8 object-cover object-top" style={{ background: `${t.accent}33` }} />
      <span className="min-w-0 flex-1 truncate">{p.fullname} <span className="text-cream/40">{p.regNo}</span></span>
      <Badge color={t.accent}>{t.code}</Badge>
      <span className="w-16 text-right font-display text-xs text-gold">{inr(p.basePrice)}</span>
      {children}
    </li>
  );
}

export default function AdminAuctionConsole() {
  const toast = useToast();
  const dialog = useDialog();
  const { snap, viewers, flash, serverNow, refresh } = useAuction();
  const now = useTicker(serverNow, 250);
  const [pools, setPools] = useState<Pools | null>(null);
  const [busy, setBusy] = useState(false);
  const [autoClose, setAutoClose] = useState(true);
  const [cfg, setCfg] = useState<Pools["config"] | null>(null);
  const [order, setOrder] = useState<"random" | "tier" | "position" | "registration">("random");
  const [force, setForce] = useState({ teamId: "", amount: "" });
  const [cut, setCut] = useState("0");
  const closedFor = useRef<string | null>(null);

  const loadPools = useCallback(async () => {
    const p = await api<Pools>("/api/admin/auction/pools");
    setPools(p);
    setCfg((c) => c ?? p.config);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads server data; state is set when the response arrives
  useEffect(() => { loadPools().catch((e) => toast(e.message, "error")); }, [loadPools, toast]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads server data; state is set when the response arrives
  useEffect(() => { if (snap) loadPools().catch(() => {}); }, [snap?.version, loadPools]); // eslint-disable-line react-hooks/exhaustive-deps

  const cmd = useCallback(async (body: Record<string, unknown>, ok?: string) => {
    setBusy(true);
    try {
      await api("/api/admin/auction", { body });
      if (ok) toast(ok, "success");
      await Promise.all([refresh(), loadPools()]);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }, [refresh, loadPools, toast]);

  // Auto-close: when the clock hits zero, sell to the leader or mark unsold.
  const left = secondsLeft(snap, now);
  useEffect(() => {
    if (!autoClose || !snap?.lot.player || snap.status !== "live" || left !== 0) return;
    const key = `${snap.lot.player._id}:${snap.version}`;
    if (closedFor.current === key) return;
    closedFor.current = key;
    const id = setTimeout(() => cmd({ cmd: "close" }), 600); // small grace for in-flight bids
    return () => clearTimeout(id);
  }, [autoClose, left, snap, cmd]);

  if (!snap) return <p className="text-cream/60">Loading auction…</p>;
  const hasLot = !!snap.lot.player;

  return (
    <div>
      <AdminHeader
        title="Auction console"
        subtitle={`${snap.season.name} · Round ${snap.round} · ${snap.status.toUpperCase()}`}
        actions={<>
          <Link href="/auction" target="_blank" className="inline-flex items-center gap-1 border border-white/20 px-3 py-1.5 font-cond text-xs tracking-[0.15em] uppercase"><ExternalLink size={12} />Public view</Link>
          <Link href="/auction/tv" target="_blank" className="inline-flex items-center gap-1 border border-white/20 px-3 py-1.5 font-cond text-xs tracking-[0.15em] uppercase"><Tv size={12} />Big screen</Link>
        </>}
      />

      {/* control bar */}
      <div className="sticky top-0 z-20 mb-6 flex flex-wrap items-center gap-2 border border-white/10 bg-ink-2/95 p-3 backdrop-blur">
        {snap.status === "setup" && <SmallButton tone="primary" disabled={busy} onClick={() => cmd({ cmd: "start" }, "Auction is live")}><Play size={12} className="inline" /> Start auction</SmallButton>}
        {snap.status === "ended" && <SmallButton tone="primary" disabled={busy} onClick={async () => (await dialog.confirm({ title: "Reopen the auction?", message: "All sales so far are kept. The auction comes back paused, so you can bring up the next player and resume.", confirmLabel: "Reopen" })) && cmd({ cmd: "reopen" }, "Auction reopened (paused)")}><RotateCcw size={12} className="inline" /> Reopen auction</SmallButton>}
        {snap.status === "live" && <SmallButton disabled={busy} onClick={() => cmd({ cmd: "pause" })}><Pause size={12} className="inline" /> Pause</SmallButton>}
        {snap.status === "paused" && <SmallButton tone="primary" disabled={busy} onClick={() => cmd({ cmd: "resume" })}><Play size={12} className="inline" /> Resume</SmallButton>}
        <span className="mx-1 h-5 w-px bg-white/10" />
        <SmallButton tone="gold" disabled={busy || hasLot || snap.counts.queue === 0} onClick={() => cmd({ cmd: "next" })}><SkipForward size={12} className="inline" /> Next player</SmallButton>
        <SmallButton tone="primary" disabled={busy || !hasLot} onClick={() => cmd({ cmd: "close", force: true })}><Gavel size={12} className="inline" /> {snap.lot.leadingTeamId ? `Sell now ${inr(snap.lot.currentBid)}` : "Close (unsold)"}</SmallButton>
        <SmallButton disabled={busy || !hasLot} onClick={() => cmd({ cmd: "unsold" })}><Ban size={12} className="inline" /> Mark unsold</SmallButton>
        <SmallButton disabled={busy || !hasLot} onClick={() => cmd({ cmd: "skip" })}>Skip (back of queue)</SmallButton>
        <SmallButton tone="danger" disabled={busy || hasLot || snap.recentSales.length === 0} onClick={async () => (await dialog.confirm({ title: "Undo the last sale?", message: "The player returns to the front of the queue and the purse is refunded.", confirmLabel: "Undo sale", tone: "danger" })) && cmd({ cmd: "undo_sale" }, "Last sale undone")}><Undo2 size={12} className="inline" /> Undo last sale</SmallButton>
        <label className="ml-auto flex items-center gap-2 font-cond text-xs tracking-wider uppercase">
          <Checkbox checked={autoClose} onCheckedChange={setAutoClose} label="Auto-close at 0:00" />
        </label>
      </div>

      <AuctionStage snap={snap} serverNow={serverNow} flash={flash} viewers={viewers} mode="admin" />

      <div className="mt-8 grid gap-6 xl:grid-cols-3">
        {/* force sell + purses */}
        <Panel title="Manual sale">
          <p className="mb-3 text-xs text-cream/50">Use when a bid was agreed in the room but not entered online.</p>
          <div className="grid gap-2">
            <Select value={force.teamId} onValueChange={(v) => setForce({ ...force, teamId: v })} placeholder="Choose team" aria-label="Team"
              options={snap.teams.map((t) => ({ value: t._id, label: `${t.name} (${inr(t.purseRemaining)})` }))} />
            <Input type="number" min={0} step={500} placeholder="Amount ₹" value={force.amount} onChange={(e) => setForce({ ...force, amount: e.target.value })} />
            <SmallButton tone="primary" disabled={busy || !hasLot || !force.teamId || !force.amount} onClick={async () => (await dialog.confirm({ title: `Sell ${snap.lot.player?.fullname}?`, message: `To ${snap.teams.find((t) => t._id === force.teamId)?.name} for ${inr(Number(force.amount))}.`, confirmLabel: "Sell" })) && cmd({ cmd: "sell", teamId: force.teamId, amount: Number(force.amount) }, "Sold")}>Sell current player</SmallButton>
          </div>
          <p className="mt-5 mb-2 font-cond text-[11px] tracking-[0.25em] text-muted uppercase">Adjust purse</p>
          <div className="space-y-1">
            {snap.teams.map((t) => (
              <div key={t._id} className="flex items-center justify-between text-sm">
                <span className="truncate">{t.name}</span>
                <span className="flex items-center gap-1">
                  <span className="w-20 text-right font-display text-gold">{inr(t.purseRemaining)}</span>
                  <button className="px-1.5 text-cream/50 hover:text-cream" aria-label={`Add to ${t.name} purse`} onClick={async () => { const v = await dialog.prompt({ title: `Adjust ${t.name}'s purse`, message: "Amount in ₹ to add. Use a negative number to deduct.", inputType: "number", placeholder: "e.g. 10000 or -5000", confirmLabel: "Adjust" }); const d = Number(v); if (v && d) cmd({ cmd: "adjust_purse", teamId: t._id, delta: d }, "Purse adjusted"); }}>±</button>
                </span>
              </div>
            ))}
          </div>
        </Panel>

        {/* queue */}
        <Panel title={`Queue (${pools?.queue.length ?? 0})`} actions={
          <div className="flex gap-1">
            <Select value={order} onValueChange={(v) => setOrder(v as typeof order)} uiSize="sm" className="!w-40" aria-label="Queue order"
              options={[{ value: "random", label: "Random" }, { value: "tier", label: "By tier" }, { value: "position", label: "By position" }, { value: "registration", label: "By registration" }]} />
            <SmallButton disabled={busy || hasLot} onClick={async () => (await dialog.confirm({ title: "Rebuild the queue?", message: "Uses all approved players in the chosen order.", confirmLabel: "Build queue" })) && cmd({ cmd: "build_queue", order, source: "approved" }, "Queue built")}><Shuffle size={12} className="inline" /> Build</SmallButton>
          </div>
        }>
          {pools && pools.approvedNotQueued.length > 0 && (
            <p className="mb-2 border-l-2 border-gold bg-gold/10 p-2 text-xs">{pools.approvedNotQueued.length} approved player(s) aren&apos;t in the queue yet. Click Build to add them.</p>
          )}
          <ol className="max-h-[420px] divide-y divide-white/5 overflow-y-auto pr-1">
            {pools?.queue.map((p, i) => (
              <PlayerRow key={p._id} p={p}>
                <button aria-label="Move up" disabled={i === 0 || busy} className="text-cream/50 hover:text-cream disabled:opacity-20" onClick={() => { const ids = pools.queue.map((x) => x._id); [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]]; cmd({ cmd: "set_queue", playerIds: ids }); }}><ArrowUp size={14} /></button>
                <button aria-label="Move down" disabled={i === pools.queue.length - 1 || busy} className="text-cream/50 hover:text-cream disabled:opacity-20" onClick={() => { const ids = pools.queue.map((x) => x._id); [ids[i + 1], ids[i]] = [ids[i], ids[i + 1]]; cmd({ cmd: "set_queue", playerIds: ids }); }}><ArrowDown size={14} /></button>
                <button disabled={busy || hasLot} className="font-cond text-[10px] tracking-wider text-gold uppercase disabled:opacity-30" onClick={() => cmd({ cmd: "next", playerId: p._id })}>Up now</button>
              </PlayerRow>
            ))}
            {pools?.queue.length === 0 && <li className="py-3 text-sm text-cream/50">Queue is empty.</li>}
          </ol>
        </Panel>

        {/* unsold + reauction */}
        <Panel title={`Unsold pool (${pools?.unsold.length ?? 0})`}>
          <ol className="max-h-[300px] divide-y divide-white/5 overflow-y-auto">
            {pools?.unsold.map((p) => <PlayerRow key={p._id} p={p} />)}
            {pools?.unsold.length === 0 && <li className="py-3 text-sm text-cream/50">No unsold players.</li>}
          </ol>
          <div className="mt-4 flex items-end gap-2">
            <Field label="Cut base price by %"><Input type="number" min={0} max={90} value={cut} onChange={(e) => setCut(e.target.value)} /></Field>
            <SmallButton tone="gold" disabled={busy || hasLot || !pools?.unsold.length} onClick={async () => (await dialog.confirm({ title: `Start round ${snap.round + 1}?`, message: `${pools?.unsold.length} unsold players go back into the queue${Number(cut) ? ` with base prices cut by ${cut}%` : ""}.`, confirmLabel: "Start round" })) && cmd({ cmd: "reauction", basePriceCutPct: Number(cut) || 0 }, "Re-auction round started")}><RotateCcw size={12} className="inline" /> Re-auction</SmallButton>
          </div>
        </Panel>
      </div>

      {/* settings */}
      {cfg && (
        <div className="mt-6">
          <Panel title="Rules">
            <div className="grid gap-4 md:grid-cols-4">
              <Field label="Bid timer (sec)"><Input type="number" min={5} max={600} value={cfg.bidTimerSec} onChange={(e) => setCfg({ ...cfg, bidTimerSec: +e.target.value })} /></Field>
              <Field label="Anti-snipe window (sec)" hint="Late bids reset the clock to this"><Input type="number" min={0} max={120} value={cfg.antiSnipeSec} onChange={(e) => setCfg({ ...cfg, antiSnipeSec: +e.target.value })} /></Field>
              <Field label="Default base price ₹" hint="Used when a player has none"><Input type="number" min={0} step={500} value={cfg.defaultBasePrice} onChange={(e) => setCfg({ ...cfg, defaultBasePrice: +e.target.value })} /></Field>
              <div>
                <p className="font-cond text-[11px] tracking-[0.25em] text-muted uppercase">Bid increments</p>
                {cfg.increments.map((inc, i) => (
                  <div key={i} className="mt-1 flex items-center gap-1 text-xs">
                    <span className="text-cream/50">below</span>
                    <Input type="number" value={inc.upTo >= 1e11 ? "" : inc.upTo} placeholder="∞" onChange={(e) => { const xs = [...cfg.increments]; xs[i] = { ...inc, upTo: Number(e.target.value) || 1e12 }; setCfg({ ...cfg, increments: xs }); }} className="!py-1" />
                    <span className="text-cream/50">+</span>
                    <Input type="number" value={inc.step} onChange={(e) => { const xs = [...cfg.increments]; xs[i] = { ...inc, step: Number(e.target.value) }; setCfg({ ...cfg, increments: xs }); }} className="!py-1" />
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <SmallButton tone="primary" disabled={busy} onClick={() => cmd({ cmd: "configure", ...cfg }, "Rules saved")}>Save rules</SmallButton>
              <SmallButton tone="danger" disabled={busy || hasLot || snap.status === "ended"} onClick={async () => (await dialog.confirm({ title: "End the auction?", message: "Bidding closes for this season. You can reopen it later if needed.", confirmLabel: "End auction", tone: "danger" })) && cmd({ cmd: "end" }, "Auction ended")}><Flag size={12} className="inline" /> End auction</SmallButton>
            </div>
          </Panel>

          <div className="mt-6 border border-crimson/40 bg-crimson/[0.06] p-5">
            <p className="font-cond text-xs tracking-[0.3em] text-crimson uppercase">Danger zone</p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
              <div className="max-w-2xl text-sm text-cream/70">
                <p className="font-display text-lg tracking-wide text-cream uppercase">Reset the auction</p>
                <p className="mt-1">
                  Start again from the beginning, for example after a test run. Every sold, unsold and queued player goes back to <b className="text-cream">approved</b>,
                  all team purses are refilled, and bids and sales are cleared. Players, teams and rules stay. This can&apos;t be undone.
                </p>
                <p className="mt-1 text-xs text-cream/50">Base prices lowered by a re-auction round are not restored; set them again in Players if needed.</p>
              </div>
              <SmallButton tone="danger" disabled={busy} onClick={async () => {
                const typed = await dialog.prompt({
                  title: "Reset the whole auction?",
                  message: `${snap.counts.sold} sale(s) will be undone and every purse refilled. Type RESET to confirm.`,
                  placeholder: "RESET",
                  requireText: "RESET",
                  confirmLabel: "Reset auction",
                  tone: "danger",
                });
                if (typed === "RESET") cmd({ cmd: "reset", confirm: "RESET" }, "Auction reset to the beginning");
              }}><RotateCcw size={12} className="inline" /> Reset auction</SmallButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
