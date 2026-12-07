"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cld } from "@/lib/img";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AdminHeader } from "@/Components/admin/AdminShell";
import { Checkbox, Input, Select, SmallButton } from "@/Components/admin/fields";
import { useDialog } from "@/Components/ui/form";
import { Skel } from "@/Components/ui/Loaders";
import AuctionCard from "@/Components/cards/AuctionCard";
import { Badge } from "@/Components/ui/primitives";
import { useToast } from "@/Components/ui/Toast";
import { api, inr } from "@/lib/api-client";
import { themeFor, POSITION_THEMES } from "@/lib/positions";
import { ageFromDob } from "@/lib/age";
import { cardFilename, cardsToZip } from "@/lib/cardExport";
import type { AdminPlayer } from "@/lib/serialize";

const STATUS_COLORS: Record<string, string> = {
  pending: "#e9b949", approved: "#2fd18a", rejected: "#888888", in_pool: "#3d8bff", sold: "#c8102e", unsold: "#a8a29a",
};

function csv(players: AdminPlayer[]) {
  const head = ["Reg no", "Name", "Position", "Age", "Place", "Phone", "Email", "Foot", "Status", "Base price", "Tier", "Sold price"];
  const rows = players.map((p) => [p.regNo, p.fullname, p.position, ageFromDob(p.dob), p.place, p.phone, p.email, p.foot, p.status, p.basePrice, p.tier, p.soldPrice]);
  return [head, ...rows].map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
}

function PlayersAdmin() {
  const toast = useToast();
  const dialog = useDialog();
  const router = useRouter();
  const sp = useSearchParams();
  const [players, setPlayers] = useState<AdminPlayer[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [basePrice, setBasePrice] = useState("");
  const [exporting, setExporting] = useState<number | null>(null);
  const exportRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const status = sp.get("status") ?? "";
  const position = sp.get("position") ?? "";

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (position) params.set("position", position);
    const d = await api<{ players: AdminPlayer[] }>(`/api/admin/players?${params}`);
    setPlayers(d.players);
    setSelected(new Set());
    setLoading(false);
  }, [status, position]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads server data; state is set when the response arrives
  useEffect(() => { load().catch((e) => toast(e.message, "error")); }, [load, toast]);

  const visible = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return players;
    return players.filter((p) => [p.fullname, p.regNo, p.phone, p.place, p.email].some((v) => v?.toLowerCase().includes(s)));
  }, [players, q]);

  // Render 50 rows at a time; filters/search start again from the top.
  const PAGE = 50;
  const listKey = `${q}|${status}|${position}|${players.length}`;
  const [rowsShown, setRowsShown] = useState({ key: listKey, n: PAGE });
  const rowLimit = rowsShown.key === listKey ? rowsShown.n : PAGE;

  const setFilter = (k: string, v: string) => {
    const p = new URLSearchParams(sp.toString());
    if (v) p.set(k, v); else p.delete(k);
    router.replace(`/admin/players?${p}`);
  };

  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allSelected = visible.length > 0 && visible.every((p) => selected.has(p._id));

  async function bulk(action: "approve" | "reject" | "reset" | "update", extra: Record<string, unknown> = {}) {
    if (selected.size === 0) { toast("Select players first", "info"); return; }
    let rejectionReason: string | undefined;
    if (action === "reject") {
      const reason = await dialog.prompt({ title: `Reject ${selected.size} player(s)?`, message: "Optional: a reason shown to the player.", placeholder: "e.g. Photo is not clear", confirmLabel: "Reject", tone: "danger", multiline: true });
      if (reason === null) return;
      rejectionReason = reason || undefined;
    }
    try {
      await api("/api/admin/players", { method: "PATCH", body: { action, ids: [...selected], rejectionReason, ...extra } });
      toast(`${selected.size} player(s) updated`, "success");
      load();
    } catch (e) { toast((e as Error).message, "error"); }
  }

  function downloadCsv() {
    const blob = new Blob([csv(visible)], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `liigassa-players-${status || "all"}.csv`;
    a.click();
  }

  async function exportCards() {
    const list = visible.filter((p) => selected.size === 0 || selected.has(p._id));
    if (list.length === 0) return;
    setExporting(0);
    try {
      // let the hidden cards render and images load
      await new Promise((r) => setTimeout(r, 800));
      await cardsToZip(
        list.map((p) => ({ el: exportRefs.current.get(p._id)!, filename: cardFilename(p.regNo, p.fullname) })).filter((x) => x.el),
        (n) => setExporting(n)
      );
      toast(`${list.length} cards exported`, "success");
    } catch (e) {
      toast(`Export failed: ${(e as Error).message}`, "error");
    } finally {
      setExporting(null);
    }
  }

  return (
    <div>
      <AdminHeader
        title="Players"
        subtitle={`${visible.length} shown · approve registrations, set base prices and export cards`}
        actions={<>
          <SmallButton onClick={downloadCsv}>Export CSV</SmallButton>
          <SmallButton tone="gold" onClick={exportCards} disabled={exporting !== null}>
            {exporting !== null ? `Exporting ${exporting}…` : `Download cards${selected.size ? ` (${selected.size})` : ""}`}
          </SmallButton>
        </>}
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {["", "pending", "approved", "rejected", "in_pool", "sold", "unsold"].map((s) => (
          <button key={s || "all"} onClick={() => setFilter("status", s)} className={`px-3 py-1.5 font-cond text-xs tracking-[0.2em] uppercase ${status === s ? "bg-crimson text-white" : "bg-ink-2 text-cream/70"}`}>
            {s ? s.replace("_", " ") : "All"}
          </button>
        ))}
      </div>
      <div className="mb-4 grid gap-2 md:grid-cols-[1fr_200px]">
        <Input placeholder="Search name, reg no, phone, place" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select value={position} onValueChange={(v) => setFilter("position", v)} aria-label="Position"
          options={[{ value: "", label: "All positions" }, ...Object.values(POSITION_THEMES).map((t) => ({ value: t.label, label: t.label }))]} />
      </div>

      {/* bulk bar */}
      <div className="sticky top-0 z-10 mb-3 flex flex-wrap items-center gap-2 border border-white/10 bg-ink-2/95 p-3 backdrop-blur">
        <span className="mr-2 font-cond text-xs tracking-wider text-cream/60 uppercase">{selected.size} selected</span>
        <SmallButton tone="primary" onClick={() => bulk("approve")}>Approve</SmallButton>
        <SmallButton tone="danger" onClick={() => bulk("reject")}>Reject</SmallButton>
        <SmallButton onClick={() => bulk("reset")}>Back to pending</SmallButton>
        <span className="mx-2 h-5 w-px bg-white/10" />
        <Input type="number" min={0} step={500} placeholder="Base price ₹" value={basePrice} onChange={(e) => setBasePrice(e.target.value)} className="!w-36" />
        <SmallButton onClick={() => basePrice && bulk("update", { basePrice: Number(basePrice) })}>Set base price</SmallButton>
        <Select value="" placeholder="Set tier…" onValueChange={(v) => { if (v) bulk("update", { tier: v }); }} className="!w-36" aria-label="Set tier" options={[{ value: "marquee", label: "Marquee" }, { value: "A", label: "Tier A" }, { value: "B", label: "Tier B" }, { value: "C", label: "Tier C" }]} />
      </div>

      <div className="overflow-x-auto border border-white/10">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="bg-ink-2 font-cond text-[11px] tracking-[0.2em] text-muted uppercase">
            <tr>
              <th className="w-10 p-3"><Checkbox aria-label="Select all" checked={allSelected} onCheckedChange={() => setSelected(allSelected ? new Set() : new Set(visible.map((p) => p._id)))} /></th>
              <th className="p-3 text-left">Player</th><th className="p-3 text-left">Position</th><th className="p-3 text-left">Age</th>
              <th className="p-3 text-left">Contact</th><th className="p-3 text-left">Status</th><th className="p-3 text-right">Base</th><th className="p-3" />
            </tr>
          </thead>
          <tbody className={`divide-y divide-white/5 transition-opacity ${loading && players.length ? "opacity-50" : ""}`} aria-busy={loading}>
            {loading && players.length === 0 && Array.from({ length: 8 }, (_, i) => (
              <tr key={`sk${i}`} className="border-t border-white/5" aria-hidden>
                <td className="p-3"><Skel className="h-4 w-4" /></td>
                <td className="p-3"><div className="flex items-center gap-3"><Skel className="h-10 w-10" /><div className="space-y-1.5"><Skel className="h-3.5 w-36" /><Skel className="h-3 w-20" /></div></div></td>
                {Array.from({ length: 6 }, (_, c) => <td key={c} className="p-3"><Skel className="h-3.5 w-16" /></td>)}
              </tr>
            ))}
            {!loading && visible.length === 0 && <tr><td colSpan={8} className="p-6 text-center text-cream/50">No players match.</td></tr>}
            {visible.slice(0, rowLimit).map((p) => {
              const t = themeFor(p.position);
              return (
                <tr key={p._id} className={selected.has(p._id) ? "bg-white/5" : ""}>
                  <td className="p-3"><Checkbox aria-label={`Select ${p.fullname}`} checked={selected.has(p._id)} onCheckedChange={() => toggle(p._id)} /></td>
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={cld(p.image, 96)} alt="" loading="lazy" decoding="async" className="h-11 w-11 object-cover object-top" style={{ background: `${t.accent}33` }} />
                      <div><p className="font-medium">{p.fullname}</p><p className="text-xs text-cream/50">{p.regNo} · {p.place}</p></div>
                    </div>
                  </td>
                  <td className="p-3"><Badge color={t.accent}>{t.code}</Badge>{p.tier && <span className="ml-2 text-xs text-gold">{p.tier === "marquee" ? "★ Marquee" : `Tier ${p.tier}`}</span>}</td>
                  <td className="p-3">{ageFromDob(p.dob) ?? "—"}</td>
                  <td className="p-3 text-xs text-cream/70"><a href={`tel:${p.phone}`} className="block">{p.phone}</a><span className="block truncate">{p.email}</span></td>
                  <td className="p-3"><Badge color={STATUS_COLORS[p.status] ?? "#888"}>{p.status.replace("_", " ")}</Badge>{p.rejectionReason && <p className="mt-1 max-w-40 truncate text-xs text-cream/40" title={p.rejectionReason}>{p.rejectionReason}</p>}</td>
                  <td className="p-3 text-right font-display text-gold">{p.status === "sold" ? inr(p.soldPrice) : inr(p.basePrice)}</td>
                  <td className="p-3 text-right"><Link href={`/admin/players/${p._id}`} className="font-cond text-xs tracking-wider text-gold uppercase hover:underline">Card studio</Link></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {visible.length > rowLimit && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm text-cream/60">
          Showing {rowLimit} of {visible.length}
          <SmallButton onClick={() => setRowsShown({ key: listKey, n: rowLimit + PAGE })}>Show {Math.min(PAGE, visible.length - rowLimit)} more</SmallButton>
          <SmallButton onClick={() => setRowsShown({ key: listKey, n: visible.length })}>Show all</SmallButton>
        </div>
      )}

      {/* off-screen cards for ZIP export */}
      {exporting !== null && (
        <div aria-hidden className="pointer-events-none fixed top-0 left-[-10000px] w-[1000px]">
          {visible.filter((p) => selected.size === 0 || selected.has(p._id)).map((p) => (
            <div key={p._id} className="mb-4">
              <AuctionCard
                ref={(el) => { if (el) exportRefs.current.set(p._id, el); }}
                player={p}
                animate={false}
                state={p.status === "sold" ? "sold" : p.status === "pending" ? "pending" : "approved"}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return <Suspense><PlayersAdmin /></Suspense>;
}
