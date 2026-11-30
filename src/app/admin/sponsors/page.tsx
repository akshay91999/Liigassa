"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminHeader } from "@/Components/admin/AdminShell";
import { Checkbox, Field, Input, Panel, Select, SmallButton } from "@/Components/admin/fields";
import { useDialog } from "@/Components/ui/form";
import Uploader from "@/Components/admin/Uploader";
import { useToast } from "@/Components/ui/Toast";
import { api } from "@/lib/api-client";

interface Sponsor { _id?: string; name: string; logo: string; url?: string; tier: string; order: number; active: boolean }
const EMPTY: Sponsor = { name: "", logo: "", url: "", tier: "partner", order: 0, active: true };

export default function AdminSponsors() {
  const toast = useToast();
  const [loaded, setLoaded] = useState(false);
  const dialog = useDialog();
  const [items, setItems] = useState<Sponsor[]>([]);
  const [form, setForm] = useState<Sponsor>(EMPTY);

  const load = useCallback(async () => setItems((await api<{ items: Sponsor[] }>("/api/admin/sponsors")).items), []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads server data; state is set when the response arrives
  useEffect(() => { load().catch((e) => toast(e.message, "error")).finally(() => setLoaded(true)); }, [load, toast]);

  async function save() {
    try {
      const { _id, ...body } = form;
      if (_id) await api(`/api/admin/sponsors/${_id}`, { method: "PATCH", body });
      else await api("/api/admin/sponsors", { body });
      toast("Sponsor saved", "success");
      setForm(EMPTY);
      load();
    } catch (e) { toast((e as Error).message, "error"); }
  }

  return (
    <div>
      <AdminHeader loading={!loaded} skeleton="cards" title="Sponsors" subtitle="Shown on the home page, footer and the auction big screen" />
      <Panel title={form._id ? "Edit sponsor" : "Add sponsor"}>
        <div className="grid gap-3 md:grid-cols-6">
          <Field label="Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Website"><Input value={form.url ?? ""} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://" /></Field>
          <Field label="Tier"><Select value={form.tier} onValueChange={(v) => setForm({ ...form, tier: v })} options={[{ value: "title", label: "Title" }, { value: "gold", label: "Gold" }, { value: "silver", label: "Silver" }, { value: "partner", label: "Partner" }]} /></Field>
          <Field label="Order"><Input type="number" value={form.order} onChange={(e) => setForm({ ...form, order: +e.target.value })} /></Field>
          <Field label="Logo">
            <div className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {form.logo && <img src={form.logo} alt="" className="h-9 w-9 bg-white object-contain p-1" />}
              <Uploader folder="sponsors" label={form.logo ? "Replace" : "Upload"} onDone={([f]) => setForm({ ...form, logo: f.url })} />
            </div>
          </Field>
          <div className="flex items-end pb-2"><Checkbox checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} label="Active" /></div>
        </div>
        <div className="mt-4 flex gap-2">
          <SmallButton tone="primary" onClick={save} disabled={!form.name || !form.logo}>Save</SmallButton>
          {form._id && <SmallButton onClick={() => setForm(EMPTY)}>Cancel</SmallButton>}
        </div>
      </Panel>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((s) => (
          <div key={s._id} className={`border border-white/10 bg-ink-2 p-4 ${s.active ? "" : "opacity-50"}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.logo} alt="" className="h-16 w-full bg-white object-contain p-2" />
            <p className="mt-2 font-display uppercase">{s.name}</p>
            <p className="font-cond text-xs tracking-wider text-gold uppercase">{s.tier}</p>
            <div className="mt-3 flex gap-2">
              <SmallButton onClick={() => setForm({ ...s, url: s.url ?? "" })}>Edit</SmallButton>
              <SmallButton tone="danger" onClick={async () => { if (await dialog.confirm({ title: `Remove ${s.name}?`, confirmLabel: "Remove", tone: "danger" })) { await api(`/api/admin/sponsors/${s._id}`, { method: "DELETE" }); load(); } }}>Delete</SmallButton>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
