"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import { AdminHeader } from "@/Components/admin/AdminShell";
import { Field, Input, Panel, Select, SmallButton } from "@/Components/admin/fields";
import { useToast } from "@/Components/ui/Toast";
import Uploader from "@/Components/admin/Uploader";
import { useDialog } from "@/Components/ui/form";
import { api, inr, ApiError } from "@/lib/api-client";

type Limit = { min: number; max: number };
type Limits = Record<"Goalkeeper" | "Defender" | "Midfielder" | "Forward", Limit>;
interface TeamRow {
  _id: string; name: string; crest: string; primaryColor: string; purseTotal: number; purseRemaining: number;
  squadMin: number; squadMax: number; positionLimits: Limits; ownerUserId: string | null; squadCount: number;
}
interface Owner { _id: string; name: string; email: string; teamId: string | null }

const EMPTY = {
  name: "", crest: "", primaryColor: "#c8102e", purseTotal: 300000, squadMin: 11, squadMax: 15, ownerUserId: "",
  positionLimits: { Goalkeeper: { min: 1, max: 2 }, Defender: { min: 3, max: 6 }, Midfielder: { min: 3, max: 6 }, Forward: { min: 2, max: 5 } } as Limits,
};

export default function AdminTeams() {
  const toast = useToast();
  const [loaded, setLoaded] = useState(false);
  const dialog = useDialog();
  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [owners, setOwners] = useState<Owner[]>([]);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  const load = useCallback(async () => {
    const d = await api<{ teams: TeamRow[]; owners: Owner[] }>("/api/admin/teams");
    setTeams(d.teams);
    setOwners(d.owners);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads server data; state is set when the response arrives
  useEffect(() => { load().catch((e) => toast(e.message, "error")).finally(() => setLoaded(true)); }, [load, toast]);

  function edit(t?: TeamRow) {
    setErrors({});
    if (!t) { setForm(EMPTY); setEditing("new"); return; }
    setForm({ name: t.name, crest: t.crest, primaryColor: t.primaryColor, purseTotal: t.purseTotal, squadMin: t.squadMin, squadMax: t.squadMax, positionLimits: t.positionLimits, ownerUserId: t.ownerUserId ?? "" });
    setEditing(t._id);
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    try {
      const body = { ...form, ownerUserId: form.ownerUserId || null };
      if (editing === "new") await api("/api/admin/teams", { body });
      else await api(`/api/admin/teams/${editing}`, { method: "PATCH", body });
      toast("Team saved", "success");
      setEditing(null);
      load();
    } catch (err) {
      if (err instanceof ApiError) { setErrors(err.fieldErrors ?? {}); toast(err.message, "error"); }
    }
  }

  async function remove(t: TeamRow) {
    if (!(await dialog.confirm({ title: `Delete ${t.name}?`, message: "This can't be undone.", confirmLabel: "Delete", tone: "danger" }))) return;
    try { await api(`/api/admin/teams/${t._id}`, { method: "DELETE" }); toast("Team deleted", "success"); load(); }
    catch (err) { toast((err as Error).message, "error"); }
  }

  const setLimit = (pos: keyof Limits, k: keyof Limit, v: number) =>
    setForm((f) => ({ ...f, positionLimits: { ...f.positionLimits, [pos]: { ...f.positionLimits[pos], [k]: v } } }));

  return (
    <div>
      <AdminHeader loading={!loaded} skeleton="cards" title="Teams" subtitle="Purses, squad sizes and position limits used by the auction" actions={<SmallButton tone="primary" onClick={() => edit()}>Add team</SmallButton>} />

      {editing && (
        <Panel title={editing === "new" ? "New team" : "Edit team"}>
          <form onSubmit={save} className="grid gap-4 md:grid-cols-3">
            <Field label="Name" error={errors.name?.[0]}><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Crest image path or URL" error={errors.crest?.[0]} hint="e.g. /teams/team1.jpeg, or upload">
              <div className="flex gap-2"><Input value={form.crest} onChange={(e) => setForm({ ...form, crest: e.target.value })} /><Uploader folder="crests" label="Upload" onDone={([f]) => setForm((x) => ({ ...x, crest: f.url }))} /></div>
            </Field>
            <Field label="Primary colour"><Input type="color" value={form.primaryColor} onChange={(e) => setForm({ ...form, primaryColor: e.target.value })} className="h-[38px] p-1" /></Field>
            <Field label="Purse (₹)" error={errors.purseTotal?.[0]}><Input type="number" min={0} step={1000} value={form.purseTotal} onChange={(e) => setForm({ ...form, purseTotal: +e.target.value })} /></Field>
            <Field label="Squad min"><Input type="number" min={1} value={form.squadMin} onChange={(e) => setForm({ ...form, squadMin: +e.target.value })} /></Field>
            <Field label="Squad max" error={errors.squadMax?.[0]}><Input type="number" min={1} value={form.squadMax} onChange={(e) => setForm({ ...form, squadMax: +e.target.value })} /></Field>
            <Field label="Owner account">
              <Select value={form.ownerUserId} onValueChange={(v) => setForm({ ...form, ownerUserId: v })}
                options={[{ value: "", label: "No owner yet" }, ...owners.map((o) => ({ value: o._id, label: `${o.name} (${o.email})` }))]} />
            </Field>
            <div className="md:col-span-3">
              <p className="mb-2 font-cond text-[11px] tracking-[0.25em] text-muted uppercase">Position limits (min / max)</p>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {(Object.keys(form.positionLimits) as (keyof Limits)[]).map((pos) => (
                  <div key={pos} className="border border-white/10 p-3">
                    <p className="mb-2 text-sm">{pos}</p>
                    <div className="flex gap-2">
                      <Input aria-label={`${pos} minimum`} type="number" min={0} value={form.positionLimits[pos].min} onChange={(e) => setLimit(pos, "min", +e.target.value)} />
                      <Input aria-label={`${pos} maximum`} type="number" min={0} value={form.positionLimits[pos].max} onChange={(e) => setLimit(pos, "max", +e.target.value)} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex gap-2 md:col-span-3">
              <SmallButton type="submit" tone="primary">Save team</SmallButton>
              <SmallButton onClick={() => setEditing(null)}>Cancel</SmallButton>
            </div>
          </form>
        </Panel>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {teams.map((t) => {
          const owner = owners.find((o) => o._id === t.ownerUserId);
          const spentPct = t.purseTotal ? Math.round(((t.purseTotal - t.purseRemaining) / t.purseTotal) * 100) : 0;
          return (
            <div key={t._id} className="relative border border-white/10 bg-ink-2 p-4">
              <span className="absolute inset-x-0 top-0 h-[3px]" style={{ background: t.primaryColor }} />
              <div className="flex items-center gap-3">
                <Image src={t.crest} alt="" width={56} height={56} className="h-14 w-14 object-contain" unoptimized={t.crest.startsWith("http")} />
                <div className="min-w-0">
                  <p className="truncate font-display text-lg tracking-wide uppercase">{t.name}</p>
                  <p className="truncate text-xs text-cream/60">{owner ? `Owner: ${owner.name}` : "No owner assigned"}</p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
                <div><p className="text-xs text-cream/50">Purse left</p><p className="font-display text-gold">{inr(t.purseRemaining)}</p></div>
                <div><p className="text-xs text-cream/50">Squad</p><p className="font-display">{t.squadCount} / {t.squadMax}</p></div>
              </div>
              <div className="mt-2 h-1.5 bg-white/5"><div className="h-full bg-gold" style={{ width: `${spentPct}%` }} /></div>
              <div className="mt-4 flex gap-2">
                <SmallButton onClick={() => edit(t)}>Edit</SmallButton>
                <SmallButton tone="danger" onClick={() => remove(t)}>Delete</SmallButton>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
