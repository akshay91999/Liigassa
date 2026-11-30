"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AdminHeader } from "@/Components/admin/AdminShell";
import { Checkbox, Field, Input, Panel, SmallButton, Textarea } from "@/Components/admin/fields";
import { useDialog } from "@/Components/ui/form";
import Uploader from "@/Components/admin/Uploader";
import { Badge } from "@/Components/ui/primitives";
import { useToast } from "@/Components/ui/Toast";
import { api } from "@/lib/api-client";

interface Post { _id?: string; slug?: string; title: string; excerpt: string; body: string; cover?: string; published: boolean; publishedAt?: string }
const EMPTY: Post = { title: "", excerpt: "", body: "", cover: "", published: false };

export default function AdminNews() {
  const toast = useToast();
  const [loaded, setLoaded] = useState(false);
  const dialog = useDialog();
  const [items, setItems] = useState<Post[]>([]);
  const [form, setForm] = useState<Post | null>(null);

  const load = useCallback(async () => setItems((await api<{ items: Post[] }>("/api/admin/news")).items), []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads server data; state is set when the response arrives
  useEffect(() => { load().catch((e) => toast(e.message, "error")).finally(() => setLoaded(true)); }, [load, toast]);

  async function save() {
    if (!form) return;
    try {
      const { _id, title, excerpt, body, cover, published } = form;
      const payload = { title, excerpt, body, cover: cover || "", published };
      if (_id) await api(`/api/admin/news/${_id}`, { method: "PATCH", body: payload });
      else await api("/api/admin/news", { body: payload });
      toast(published ? "Published" : "Draft saved", "success");
      setForm(null);
      load();
    } catch (e) { toast((e as Error).message, "error"); }
  }

  return (
    <div>
      <AdminHeader loading={!loaded} skeleton="list" title="News" subtitle="Match reports, announcements and auction recaps" actions={!form && <SmallButton tone="primary" onClick={() => setForm(EMPTY)}>New post</SmallButton>} />
      {form && (
        <Panel title={form._id ? "Edit post" : "New post"}>
          <div className="grid gap-3">
            <Field label="Title"><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
            <Field label="Summary (shown on cards)"><Input value={form.excerpt} onChange={(e) => setForm({ ...form, excerpt: e.target.value })} /></Field>
            <Field label="Cover image">
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {form.cover && <img src={form.cover} alt="" className="h-16 w-28 object-cover" />}
                <Uploader folder="news" label={form.cover ? "Replace" : "Upload"} onDone={([f]) => setForm({ ...form, cover: f.url })} />
              </div>
            </Field>
            <Field label="Story" hint="Leave a blank line between paragraphs. Lines starting with ## become headings.">
              <Textarea rows={14} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
            </Field>
            <Checkbox checked={form.published} onCheckedChange={(v) => setForm({ ...form, published: v })} label="Published (visible on the site)" />
            <div className="flex gap-2"><SmallButton tone="primary" onClick={save} disabled={form.title.length < 3}>Save</SmallButton><SmallButton onClick={() => setForm(null)}>Cancel</SmallButton></div>
          </div>
        </Panel>
      )}
      <div className="mt-6 divide-y divide-white/5 border border-white/10">
        {items.map((p) => (
          <div key={p._id} className="flex items-center gap-4 bg-ink-2 p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {p.cover ? <img src={p.cover} alt="" className="h-12 w-20 object-cover" /> : <div className="h-12 w-20 bg-white/5" />}
            <div className="min-w-0 flex-1"><p className="truncate font-medium">{p.title}</p><p className="truncate text-xs text-cream/50">{p.excerpt}</p></div>
            <Badge color={p.published ? "#2fd18a" : "#a8a29a"}>{p.published ? "Published" : "Draft"}</Badge>
            {p.published && p.slug && <Link href={`/news/${p.slug}`} target="_blank" className="font-cond text-xs tracking-wider text-gold uppercase">View</Link>}
            <SmallButton onClick={() => setForm({ ...p, cover: p.cover ?? "" })}>Edit</SmallButton>
            <SmallButton tone="danger" onClick={async () => { if (await dialog.confirm({ title: "Delete this post?", message: "This can't be undone.", confirmLabel: "Delete", tone: "danger" })) { await api(`/api/admin/news/${p._id}`, { method: "DELETE" }); load(); } }}>Delete</SmallButton>
          </div>
        ))}
        {loaded && items.length === 0 && <p className="p-6 text-center text-cream/50">No posts yet.</p>}
      </div>
    </div>
  );
}
