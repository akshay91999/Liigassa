"use client";

import { useCallback, useEffect, useState } from "react";
import { Trophy } from "lucide-react";
import { AdminHeader } from "@/Components/admin/AdminShell";
import { Field, Input, Panel, Select, SmallButton } from "@/Components/admin/fields";
import { Badge } from "@/Components/ui/primitives";
import { useToast } from "@/Components/ui/Toast";
import { api } from "@/lib/api-client";

interface SeasonRow {
  _id?: string;
  name: string;
  number: number;
  year?: number | "" | null;
  status: string;
  registrationOpen: boolean;
  registrationCloseAt?: string | null;
  auctionAt?: string | null;
  kickoffAt?: string | null;
  championName?: string;
  runnerUpName?: string;
  notes?: string;
  isCurrent?: boolean;
}

/** ISO → value for <input type="datetime-local"> in the viewer's time zone. */
const toLocal = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const fromLocal = (v: string) => (v ? new Date(v).toISOString() : null);

function SeasonForm({ initial, onSave, onCancel }: { initial: SeasonRow; onSave: (s: SeasonRow) => void; onCancel: () => void }) {
  const [s, setS] = useState(initial);
  const set = <K extends keyof SeasonRow>(k: K, v: SeasonRow[K]) => setS((x) => ({ ...x, [k]: v }));
  return (
    <div className="grid gap-3 md:grid-cols-4">
      <Field label="Name"><Input value={s.name} onChange={(e) => set("name", e.target.value)} placeholder="Season 4" /></Field>
      <Field label="Season number"><Input type="number" min={1} value={s.number} onChange={(e) => set("number", Number(e.target.value))} /></Field>
      <Field label="Year (optional)"><Input type="number" value={s.year ?? ""} onChange={(e) => set("year", e.target.value ? Number(e.target.value) : "")} /></Field>
      <Field label="Status">
        <Select value={s.status} onChange={(e) => set("status", e.target.value)}>
          <option value="upcoming">Upcoming</option><option value="registration">Registration</option><option value="auction">Auction</option>
          <option value="ongoing">Ongoing</option><option value="completed">Completed</option>
        </Select>
      </Field>
      <Field label="Champion"><Input value={s.championName ?? ""} onChange={(e) => set("championName", e.target.value)} placeholder="Team that won" /></Field>
      <Field label="Runner-up"><Input value={s.runnerUpName ?? ""} onChange={(e) => set("runnerUpName", e.target.value)} /></Field>
      <Field label="Auction date" hint="Drives the home-page countdown"><Input type="datetime-local" value={toLocal(s.auctionAt)} onChange={(e) => set("auctionAt", fromLocal(e.target.value))} /></Field>
      <Field label="Kick-off date"><Input type="datetime-local" value={toLocal(s.kickoffAt)} onChange={(e) => set("kickoffAt", fromLocal(e.target.value))} /></Field>
      <Field label="Registration closes"><Input type="datetime-local" value={toLocal(s.registrationCloseAt)} onChange={(e) => set("registrationCloseAt", fromLocal(e.target.value))} /></Field>
      <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" checked={s.registrationOpen} onChange={(e) => set("registrationOpen", e.target.checked)} />Registration open</label>
      <div className="md:col-span-2"><Field label="Notes"><Input value={s.notes ?? ""} onChange={(e) => set("notes", e.target.value)} /></Field></div>
      <div className="flex gap-2 md:col-span-4">
        <SmallButton tone="primary" onClick={() => onSave(s)}>Save season</SmallButton>
        <SmallButton onClick={onCancel}>Cancel</SmallButton>
      </div>
    </div>
  );
}

export default function AdminSeasons() {
  const toast = useToast();
  const [seasons, setSeasons] = useState<SeasonRow[]>([]);
  const [editing, setEditing] = useState<string | "new" | null>(null);

  const load = useCallback(async () => setSeasons((await api<{ seasons: SeasonRow[] }>("/api/admin/seasons")).seasons), []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads server data; state is set when the response arrives
  useEffect(() => { load().catch((e) => toast(e.message, "error")); }, [load, toast]);

  async function save(s: SeasonRow) {
    try {
      const { _id, isCurrent: _c, ...body } = s;
      if (_id) await api(`/api/admin/seasons/${_id}`, { method: "PATCH", body });
      else await api("/api/admin/seasons", { body });
      toast("Season saved", "success");
      setEditing(null);
      load();
    } catch (e) { toast((e as Error).message, "error"); }
  }

  async function makeCurrent(s: SeasonRow) {
    if (!confirm(`Switch the whole site to ${s.name}? Teams, players, the auction and fixtures are per season, so ${s.name} starts empty until you add its teams.`)) return;
    try { await api(`/api/admin/seasons/${s._id}`, { method: "PATCH", body: { makeCurrent: true } }); toast(`${s.name} is now the current season`, "success"); load(); }
    catch (e) { toast((e as Error).message, "error"); }
  }

  async function remove(s: SeasonRow) {
    if (!confirm(`Delete ${s.name}?`)) return;
    try { await api(`/api/admin/seasons/${s._id}`, { method: "DELETE" }); load(); }
    catch (e) { toast((e as Error).message, "error"); }
  }

  const next = Math.max(0, ...seasons.map((s) => s.number || 0)) + 1;

  return (
    <div>
      <AdminHeader
        title="Seasons"
        subtitle="Dates and registration for the current season, and results of past seasons (shown on the home page)"
        actions={<SmallButton tone="primary" onClick={() => setEditing("new")}>Add season</SmallButton>}
      />
      {editing === "new" && (
        <Panel title="New season">
          <SeasonForm initial={{ name: `Season ${next}`, number: next, status: "upcoming", registrationOpen: false }} onSave={save} onCancel={() => setEditing(null)} />
        </Panel>
      )}
      <div className="mt-6 space-y-3">
        {seasons.map((s) => (
          <div key={s._id} className={`border bg-ink-2 p-4 ${s.isCurrent ? "border-gold/60" : "border-white/10"}`}>
            {editing === s._id ? (
              <SeasonForm initial={s} onSave={save} onCancel={() => setEditing(null)} />
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 font-display text-xl uppercase">
                    {s.name}{s.year ? <span className="text-cream/40">· {s.year}</span> : null}
                    {s.isCurrent && <Badge color="#e9b949" solid>Current</Badge>}
                    <Badge color="#a8a29a">{s.status}</Badge>
                  </p>
                  <p className="mt-1 flex items-center gap-2 text-sm text-cream/70">
                    <Trophy size={14} className="text-gold" />
                    {s.championName ? <>Champion: <b className="text-cream">{s.championName}</b>{s.runnerUpName ? ` · Runner-up: ${s.runnerUpName}` : ""}</> : "No champion recorded"}
                  </p>
                  {s.isCurrent && (
                    <p className="mt-1 text-xs text-cream/50">
                      Registration {s.registrationOpen ? "open" : "closed"}
                      {s.auctionAt ? ` · Auction ${new Date(s.auctionAt).toLocaleString("en-IN")}` : ""}
                      {s.kickoffAt ? ` · Kick-off ${new Date(s.kickoffAt).toLocaleString("en-IN")}` : ""}
                    </p>
                  )}
                </div>
                <div className="flex gap-2">
                  <SmallButton onClick={() => setEditing(s._id!)}>Edit</SmallButton>
                  {!s.isCurrent && <SmallButton onClick={() => makeCurrent(s)}>Make current</SmallButton>}
                  {!s.isCurrent && <SmallButton tone="danger" onClick={() => remove(s)}>Delete</SmallButton>}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
