"use client";

import { useCallback, useEffect, useState } from "react";
import { Trophy } from "lucide-react";
import { AdminHeader } from "@/Components/admin/AdminShell";
import { Checkbox, DateTimePicker, Field, Input, Panel, Select, SmallButton } from "@/Components/admin/fields";
import { isoToLocalInput, localInputToIso, useDialog } from "@/Components/ui/form";
import { Badge } from "@/Components/ui/primitives";
import { useToast } from "@/Components/ui/Toast";
import { api } from "@/lib/api-client";
import Uploader from "@/Components/admin/Uploader";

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
  heroImage?: string;
  heroCaption?: string;
  isCurrent?: boolean;
}


function SeasonForm({ initial, onSave, onCancel }: { initial: SeasonRow; onSave: (s: SeasonRow) => void; onCancel: () => void }) {
  const [s, setS] = useState(initial);
  const set = <K extends keyof SeasonRow>(k: K, v: SeasonRow[K]) => setS((x) => ({ ...x, [k]: v }));
  return (
    <div className="grid gap-3 md:grid-cols-4">
      <Field label="Name"><Input value={s.name} onChange={(e) => set("name", e.target.value)} placeholder="Season 4" /></Field>
      <Field label="Season number"><Input type="number" min={1} value={s.number} onChange={(e) => set("number", Number(e.target.value))} /></Field>
      <Field label="Year (optional)"><Input type="number" value={s.year ?? ""} onChange={(e) => set("year", e.target.value ? Number(e.target.value) : "")} /></Field>
      <Field label="Status">
        <Select value={s.status} onValueChange={(v) => set("status", v)} options={[
          { value: "upcoming", label: "Upcoming" }, { value: "registration", label: "Registration" }, { value: "auction", label: "Auction" },
          { value: "ongoing", label: "Ongoing" }, { value: "completed", label: "Completed" },
        ]} />
      </Field>
      <Field label="Champion"><Input value={s.championName ?? ""} onChange={(e) => set("championName", e.target.value)} placeholder="Team that won" /></Field>
      <Field label="Runner-up"><Input value={s.runnerUpName ?? ""} onChange={(e) => set("runnerUpName", e.target.value)} /></Field>
      <Field label="Auction date" hint="Drives the home-page countdown"><DateTimePicker value={isoToLocalInput(s.auctionAt)} onChange={(v) => set("auctionAt", localInputToIso(v))} placeholder="Not set" /></Field>
      <Field label="Kick-off date"><DateTimePicker value={isoToLocalInput(s.kickoffAt)} onChange={(v) => set("kickoffAt", localInputToIso(v))} placeholder="Not set" /></Field>
      <Field label="Registration closes"><DateTimePicker value={isoToLocalInput(s.registrationCloseAt)} onChange={(v) => set("registrationCloseAt", localInputToIso(v))} placeholder="Not set" defaultTime="23:55" /></Field>
      <div className="flex items-end pb-2"><Checkbox checked={s.registrationOpen} onCheckedChange={(v) => set("registrationOpen", v)} label="Registration open" /></div>
      <div className="md:col-span-2"><Field label="Notes"><Input value={s.notes ?? ""} onChange={(e) => set("notes", e.target.value)} /></Field></div>
      <div className="grid gap-3 border-t border-white/10 pt-3 md:col-span-4 md:grid-cols-[160px_1fr_1fr]">
        <div className="relative aspect-[4/3] overflow-hidden border border-white/10 bg-ink-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- admin preview */}
          <img src={s.heroImage || "/previousseason/prevseason2.jpeg"} alt="Home page photo preview" className="h-full w-full object-cover" />
          {!s.heroImage && <span className="absolute inset-x-0 bottom-0 bg-ink/80 px-2 py-1 text-[10px] text-cream/70">Default photo</span>}
        </div>
        <Field label="Home page photo" hint="Landscape works best: players, the trophy, the floodlights. Used on the home page while this is the current season.">
          <div className="flex gap-2">
            <Input value={s.heroImage ?? ""} onChange={(e) => set("heroImage", e.target.value)} placeholder="Default Season 1 photo" />
            <Uploader folder="gallery" label="Upload" onDone={([f]) => set("heroImage", f.url)} />
            {s.heroImage && <SmallButton onClick={() => set("heroImage", "")}>Default</SmallButton>}
          </div>
        </Field>
        <Field label="Photo caption" hint="Shown on a torn-paper tag on the photo. Leave empty to hide.">
          <Input value={s.heroCaption ?? ""} onChange={(e) => set("heroCaption", e.target.value)} placeholder={s.heroImage ? "e.g. Season 2 champions · Turbo Strikers" : "Season 1 champions · United FC Anthoor"} maxLength={80} />
        </Field>
      </div>
      <div className="flex gap-2 md:col-span-4">
        <SmallButton tone="primary" onClick={() => onSave(s)}>Save season</SmallButton>
        <SmallButton onClick={onCancel}>Cancel</SmallButton>
      </div>
    </div>
  );
}

export default function AdminSeasons() {
  const toast = useToast();
  const [loaded, setLoaded] = useState(false);
  const dialog = useDialog();
  const [seasons, setSeasons] = useState<SeasonRow[]>([]);
  const [editing, setEditing] = useState<string | "new" | null>(null);

  const load = useCallback(async () => setSeasons((await api<{ seasons: SeasonRow[] }>("/api/admin/seasons")).seasons), []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads server data; state is set when the response arrives
  useEffect(() => { load().catch((e) => toast(e.message, "error")).finally(() => setLoaded(true)); }, [load, toast]);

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
    if (!(await dialog.confirm({ title: `Switch the site to ${s.name}?`, message: `Teams, players, the auction and fixtures are per season, so ${s.name} starts empty until you add its teams.`, confirmLabel: "Make current" }))) return;
    try { await api(`/api/admin/seasons/${s._id}`, { method: "PATCH", body: { makeCurrent: true } }); toast(`${s.name} is now the current season`, "success"); load(); }
    catch (e) { toast((e as Error).message, "error"); }
  }

  async function remove(s: SeasonRow) {
    if (!(await dialog.confirm({ title: `Delete ${s.name}?`, confirmLabel: "Delete", tone: "danger" }))) return;
    try { await api(`/api/admin/seasons/${s._id}`, { method: "DELETE" }); load(); }
    catch (e) { toast((e as Error).message, "error"); }
  }

  const next = Math.max(0, ...seasons.map((s) => s.number || 0)) + 1;

  return (
    <div>
      <AdminHeader loading={!loaded} skeleton="list"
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
