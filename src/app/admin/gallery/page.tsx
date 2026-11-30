"use client";

import { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";
import { AdminHeader } from "@/Components/admin/AdminShell";
import { Checkbox, Field, Input, Panel, SmallButton } from "@/Components/admin/fields";
import { useDialog } from "@/Components/ui/form";
import Uploader from "@/Components/admin/Uploader";
import { useToast } from "@/Components/ui/Toast";
import { api } from "@/lib/api-client";

interface Photo { url: string; caption?: string; width?: number; height?: number }
interface AlbumT { _id?: string; title: string; seasonName: string; photos: Photo[]; published: boolean }
const EMPTY: AlbumT = { title: "", seasonName: "Season 3", photos: [], published: true };

export default function AdminGallery() {
  const toast = useToast();
  const [loaded, setLoaded] = useState(false);
  const dialog = useDialog();
  const [items, setItems] = useState<AlbumT[]>([]);
  const [form, setForm] = useState<AlbumT | null>(null);

  const load = useCallback(async () => setItems((await api<{ items: AlbumT[] }>("/api/admin/albums")).items), []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads server data; state is set when the response arrives
  useEffect(() => { load().catch((e) => toast(e.message, "error")).finally(() => setLoaded(true)); }, [load, toast]);

  async function save() {
    if (!form) return;
    try {
      const { _id, ...body } = form;
      if (_id) await api(`/api/admin/albums/${_id}`, { method: "PATCH", body });
      else await api("/api/admin/albums", { body });
      toast("Album saved", "success");
      setForm(null);
      load();
    } catch (e) { toast((e as Error).message, "error"); }
  }

  return (
    <div>
      <AdminHeader loading={!loaded} skeleton="cards" title="Gallery" subtitle="Photo albums for matchdays, the auction and the final" actions={!form && <SmallButton tone="primary" onClick={() => setForm(EMPTY)}>New album</SmallButton>} />
      {form && (
        <Panel title={form._id ? "Edit album" : "New album"}>
          <div className="grid gap-3 md:grid-cols-3">
            <Field label="Title"><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Matchday 1" /></Field>
            <Field label="Season"><Input value={form.seasonName} onChange={(e) => setForm({ ...form, seasonName: e.target.value })} /></Field>
            <div className="flex items-end pb-2"><Checkbox checked={form.published} onCheckedChange={(v) => setForm({ ...form, published: v })} label="Published" /></div>
          </div>
          <div className="mt-4"><Uploader folder="gallery" multiple label="Add photos" onDone={(fs) => setForm((f) => f && { ...f, photos: [...f.photos, ...fs] })} /></div>
          <div className="mt-4 grid grid-cols-3 gap-2 md:grid-cols-6">
            {form.photos.map((p, i) => (
              <div key={p.url} className="group relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt="" className="aspect-square w-full object-cover" />
                <button aria-label="Remove photo" onClick={() => setForm({ ...form, photos: form.photos.filter((_, j) => j !== i) })} className="absolute top-1 right-1 bg-ink/80 p-1 opacity-0 group-hover:opacity-100"><X size={12} /></button>
                <Input uiSize="sm" value={p.caption ?? ""} placeholder="Caption" onChange={(e) => { const ps = [...form.photos]; ps[i] = { ...p, caption: e.target.value }; setForm({ ...form, photos: ps }); }} className="mt-1 w-full bg-ink px-1 text-xs outline-none" />
              </div>
            ))}
          </div>
          <div className="mt-4 flex gap-2"><SmallButton tone="primary" onClick={save} disabled={form.title.length < 2}>Save album</SmallButton><SmallButton onClick={() => setForm(null)}>Cancel</SmallButton></div>
        </Panel>
      )}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((a) => (
          <div key={a._id} className="border border-white/10 bg-ink-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {a.photos[0] ? <img src={a.photos[0].url} alt="" className="aspect-video w-full object-cover" /> : <div className="aspect-video bg-white/5" />}
            <div className="p-3">
              <p className="font-display uppercase">{a.title}</p>
              <p className="text-xs text-cream/50">{a.seasonName} · {a.photos.length} photos · {a.published ? "Published" : "Hidden"}</p>
              <div className="mt-3 flex gap-2">
                <SmallButton onClick={() => setForm(a)}>Edit</SmallButton>
                <SmallButton tone="danger" onClick={async () => { if (await dialog.confirm({ title: `Delete ${a.title}?`, message: "The album is removed from the site. Photos stay in Cloudinary.", confirmLabel: "Delete", tone: "danger" })) { await api(`/api/admin/albums/${a._id}`, { method: "DELETE" }); load(); } }}>Delete</SmallButton>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
