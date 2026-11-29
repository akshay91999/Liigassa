"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Download, Loader2, RefreshCcw, Sparkles, Undo2, Upload, X } from "lucide-react";
import AuctionCard, { type CardState } from "@/Components/cards/AuctionCard";
import { AdminHeader } from "@/Components/admin/AdminShell";
import { Field, Input, Panel, Select, SmallButton } from "@/Components/admin/fields";
import { useToast } from "@/Components/ui/Toast";
import { api, ApiError, readJson, statusMessage } from "@/lib/api-client";
import { cardFilename, cardToPng, downloadDataUrl } from "@/lib/cardExport";
import { makeCutout, WARNING_TEXT } from "@/lib/photo/cutout";
import { compressImage, extFor } from "@/lib/photo/compress";
import { POSITION_THEMES } from "@/lib/positions";
import { ageFromDob, IMAGE_TYPES } from "@/lib/validation/player";
import type { AdminPlayer } from "@/lib/serialize";

const DEFAULT_TF = { scale: 1, x: 0, y: 0, rotate: 0 };

export default function CardStudio({ initial }: { initial: AdminPlayer }) {
  const toast = useToast();
  const router = useRouter();
  const cardRef = useRef<HTMLDivElement>(null);
  const [p, setP] = useState(initial);
  const [tf, setTf] = useState(initial.photoTransform ?? DEFAULT_TF);
  const [preview, setPreview] = useState<CardState>(initial.status === "sold" ? "sold" : initial.status === "pending" ? "pending" : "approved");
  const [busy, setBusy] = useState<string | null>(null);
  // AI card photo
  const [ai, setAi] = useState<{ configured: boolean; maxPerPlayer: number } | null>(null);
  const [aiImage, setAiImage] = useState<string | null>(initial.aiImage);
  const [aiCount, setAiCount] = useState(initial.aiGenerations);
  const [aiCut, setAiCut] = useState<{ blob: Blob; url: string } | null>(null);
  const [hasBackup, setHasBackup] = useState(initial.hasBackup);

  useEffect(() => {
    api<{ configured: boolean; maxPerPlayer: number }>(`/api/admin/players/${initial._id}/ai-photo`).then(setAi).catch(() => {});
  }, [initial._id]);

  // Cut out the pending AI photo so it can be previewed on the card.
  const prepareAi = useCallback(async (url: string) => {
    setBusy("ai-cut");
    try {
      const r = await makeCutout(await (await fetch(url, { mode: "cors" })).blob());
      r.warnings.forEach((w) => toast(WARNING_TEXT[w], "info"));
      setAiCut({ blob: r.blob, url: r.previewUrl });
    } catch (e) {
      toast(`Couldn't cut out the AI photo: ${(e as Error).message}`, "error");
    } finally {
      setBusy(null);
    }
  }, [toast]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- prepares a pending AI photo left from an earlier visit
    if (initial.aiImage) prepareAi(initial.aiImage);
  }, [initial.aiImage, prepareAi]);

  async function generateAi(kit: "league" | "team") {
    setBusy(`ai-${kit}`);
    setAiCut(null);
    try {
      const r = await api<{ aiImage: string; aiGenerations: number }>(`/api/admin/players/${p._id}/ai-photo`, { body: { kit } });
      setAiImage(r.aiImage);
      setAiCount(r.aiGenerations);
      await prepareAi(r.aiImage);
    } catch (e) {
      toast((e as Error).message, "error");
      if (e instanceof ApiError && e.status === 502) setAiCount((n) => n + 1); // the paid call was attempted
      setBusy(null);
    }
  }

  async function adoptAi() {
    if (!aiCut) return;
    setBusy("ai-use");
    try {
      const fd = new FormData();
      fd.append("cutout", new File([aiCut.blob], `ai-cutout.${extFor(aiCut.blob)}`, { type: aiCut.blob.type }));
      fd.append("source", "ai");
      const res = await fetch(`/api/admin/players/${p._id}/photo`, { method: "POST", body: fd });
      const data = await readJson(res);
      if (!res.ok) throw new Error(data.error ?? statusMessage(res.status));
      setP((x) => ({ ...x, image: data.image }));
      setHasBackup(data.hasBackup);
      setTf(DEFAULT_TF);
      setAiImage(null);
      setAiCut(null);
      toast("AI photo is now on the card", "success");
    } catch (e) { toast((e as Error).message, "error"); }
    finally { setBusy(null); }
  }

  async function discardAi() {
    await api(`/api/admin/players/${p._id}/ai-photo`, { method: "DELETE" }).catch(() => {});
    setAiImage(null);
    setAiCut(null);
  }

  async function revertPhoto() {
    if (!confirm("Go back to the player's original photo?")) return;
    setBusy("revert");
    try {
      const fd = new FormData();
      fd.append("revert", "1");
      const res = await fetch(`/api/admin/players/${p._id}/photo`, { method: "POST", body: fd });
      const data = await readJson(res);
      if (!res.ok) throw new Error(data.error ?? statusMessage(res.status));
      setP((x) => ({ ...x, image: data.image }));
      setHasBackup(false);
      setTf(DEFAULT_TF);
      toast("Original photo restored", "success");
    } catch (e) { toast((e as Error).message, "error"); }
    finally { setBusy(null); }
  }

  const patch = async (body: Record<string, unknown>, msg = "Saved") => {
    try {
      await api("/api/admin/players", { method: "PATCH", body: { ids: [p._id], ...body } });
      toast(msg, "success");
      router.refresh();
    } catch (e) { toast((e as Error).message, "error"); }
  };

  async function uploadCutout(blob: Blob, original?: File) {
    const fd = new FormData();
    fd.append("cutout", new File([blob], `cutout.${extFor(blob)}`, { type: blob.type }));
    if (original) fd.append("image", await compressImage(original, { name: "original.jpg" }));
    const res = await fetch(`/api/admin/players/${p._id}/photo`, { method: "POST", body: fd });
    const data = await readJson(res);
    if (!res.ok) throw new Error(data.error ?? statusMessage(res.status));
    setP((x) => ({ ...x, image: data.image }));
    setTf(DEFAULT_TF);
  }

  async function rerun() {
    setBusy("rerun");
    try {
      const blob = await (await fetch(p.original, { mode: "cors" })).blob();
      const r = await makeCutout(blob);
      r.warnings.forEach((w) => toast(WARNING_TEXT[w], "info"));
      await uploadCutout(r.blob);
      toast("Cut-out regenerated", "success");
    } catch (e) { toast(`Couldn't regenerate: ${(e as Error).message}`, "error"); }
    finally { setBusy(null); }
  }

  async function replace(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) { toast("Use a JPG, PNG or WebP image", "error"); return; }
    setBusy("replace");
    try {
      const r = await makeCutout(file);
      r.warnings.forEach((w) => toast(WARNING_TEXT[w], "info"));
      await uploadCutout(r.blob, file);
      toast("Photo replaced", "success");
    } catch (err) { toast((err as Error).message, "error"); }
    finally { setBusy(null); }
  }

  async function download() {
    if (!cardRef.current) return;
    setBusy("download");
    try { downloadDataUrl(await cardToPng(cardRef.current), cardFilename(p.regNo, p.fullname)); }
    catch (e) { toast(`Export failed: ${(e as Error).message}`, "error"); }
    finally { setBusy(null); }
  }

  const slider = (k: keyof typeof tf, label: string, min: number, max: number, step: number) => (
    <label className="block">
      <span className="flex justify-between font-cond text-[11px] tracking-[0.2em] text-muted uppercase"><span>{label}</span><span>{tf[k].toFixed(step < 1 ? 2 : 0)}</span></span>
      <input type="range" min={min} max={max} step={step} value={tf[k]} onChange={(e) => setTf({ ...tf, [k]: Number(e.target.value) })} className="w-full accent-[#c8102e]" />
    </label>
  );

  return (
    <div>
      <Link href="/admin/players" className="mb-3 inline-flex items-center gap-1 font-cond text-xs tracking-wider text-cream/60 uppercase hover:text-cream"><ArrowLeft size={14} />All players</Link>
      <AdminHeader
        title={p.fullname}
        subtitle={`${p.regNo ?? ""} · ${p.position} · ${ageFromDob(p.dob) ?? "?"} yrs · ${p.place} · ${p.status.replace("_", " ")}`}
        actions={<>
          {p.status !== "approved" && p.status !== "sold" && <SmallButton tone="primary" onClick={() => patch({ action: "approve" }, "Approved")}>Approve</SmallButton>}
          {p.status !== "rejected" && p.status !== "sold" && <SmallButton tone="danger" onClick={() => patch({ action: "reject", rejectionReason: prompt("Reason shown to the player (optional)") ?? undefined }, "Rejected")}>Reject</SmallButton>}
        </>}
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div>
          <AuctionCard ref={cardRef} player={{ ...p, image: aiCut?.url ?? p.image, photoTransform: aiCut ? DEFAULT_TF : tf }} state={preview} soldTo="Team name" animate={false} />
          {aiCut && <p className="mt-2 border-l-2 border-gold bg-gold/10 p-2 text-xs">Previewing the AI photo. It isn&apos;t saved until you click <b>Use AI photo</b>.</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            {(["pending", "approved", "on_block", "sold", "unsold"] as CardState[]).map((s) => (
              <button key={s} onClick={() => setPreview(s)} className={`px-3 py-1 font-cond text-xs tracking-wider uppercase ${preview === s ? "bg-gold text-ink" : "bg-ink-2 text-cream/70"}`}>{s.replace("_", " ")}</button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <Panel title="Photo alignment">
            <div className="space-y-3">
              {slider("scale", "Zoom", 0.5, 2, 0.01)}
              {slider("x", "Left / right", -40, 40, 1)}
              {slider("y", "Up / down", -40, 40, 1)}
              {slider("rotate", "Tilt", -15, 15, 1)}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <SmallButton tone="primary" onClick={() => patch({ action: "update", fields: { photoTransform: tf } }, "Alignment saved")}>Save alignment</SmallButton>
              <SmallButton onClick={() => setTf(DEFAULT_TF)}>Reset</SmallButton>
            </div>
          </Panel>

          <Panel title="AI card photo">
            {!ai ? <p className="text-sm text-cream/50">Checking…</p> : !ai.configured ? (
              <p className="text-sm text-cream/60">Add <code>GEMINI_API_KEY</code> to the server environment to turn on AI photos.</p>
            ) : (
              <>
                <p className="text-xs text-cream/60">Same face, standing pose, plain jersey with no logos, on a clean background. Made by Google Gemini; nothing changes on the card until you choose <b>Use AI photo</b>.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <SmallButton tone="gold" disabled={!!busy || aiCount >= ai.maxPerPlayer || p.status === "pending" || p.status === "rejected"} onClick={() => generateAi("league")}>
                    {busy === "ai-league" ? <Loader2 size={12} className="inline animate-spin" /> : <Sparkles size={12} className="inline" />} League kit ({p.position})
                  </SmallButton>
                  {p.status === "sold" && (
                    <SmallButton tone="gold" disabled={!!busy || aiCount >= ai.maxPerPlayer} onClick={() => generateAi("team")}>
                      {busy === "ai-team" ? <Loader2 size={12} className="inline animate-spin" /> : <Sparkles size={12} className="inline" />} Team kit
                    </SmallButton>
                  )}
                  {hasBackup && <SmallButton onClick={revertPhoto} disabled={!!busy}><Undo2 size={12} className="inline" /> Back to original photo</SmallButton>}
                </div>
                <p className="mt-2 text-[11px] text-cream/40">{aiCount} of {ai.maxPerPlayer} generations used for this player{p.status === "pending" ? " · approve the player first" : ""}.</p>
                {(busy === "ai-league" || busy === "ai-team") && <p className="mt-2 text-xs text-gold">Generating… this can take up to a minute.</p>}
                {busy === "ai-cut" && <p className="mt-2 text-xs text-gold">Cutting out the AI photo…</p>}
                {aiImage && (
                  <div className="mt-3 flex gap-3 border-t border-white/10 pt-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={aiImage} alt="AI-generated photo awaiting review" className="h-32 w-auto border border-white/10 bg-white/5 object-contain" />
                    <div className="flex flex-col gap-2">
                      <p className="text-xs text-cream/70">Check the face really looks like the player before using it.</p>
                      <SmallButton tone="primary" disabled={!aiCut || !!busy} onClick={adoptAi}><Check size={12} className="inline" /> Use AI photo</SmallButton>
                      <SmallButton disabled={!!busy} onClick={discardAi}><X size={12} className="inline" /> Discard</SmallButton>
                    </div>
                  </div>
                )}
              </>
            )}
          </Panel>

          <Panel title="Photo">
            <div className="flex flex-wrap gap-2">
              <SmallButton onClick={rerun} disabled={!!busy}>{busy === "rerun" ? <Loader2 size={12} className="inline animate-spin" /> : <RefreshCcw size={12} className="inline" />} Redo cut-out</SmallButton>
              <label className={`cursor-pointer border border-white/20 px-3 py-1.5 font-cond text-xs tracking-[0.15em] uppercase hover:border-white/50 ${busy ? "pointer-events-none opacity-40" : ""}`}>
                {busy === "replace" ? <Loader2 size={12} className="inline animate-spin" /> : <Upload size={12} className="inline" />} Replace photo
                <input type="file" accept={IMAGE_TYPES.join(",")} className="sr-only" onChange={replace} />
              </label>
              <SmallButton tone="gold" onClick={download} disabled={!!busy}><Download size={12} className="inline" /> Download card</SmallButton>
              <a href={p.original} target="_blank" rel="noreferrer" className="px-3 py-1.5 font-cond text-xs tracking-[0.15em] text-cream/60 uppercase hover:text-cream">Original ↗</a>
            </div>
          </Panel>

          <Panel title="Auction details">
            <form
              className="grid grid-cols-2 gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                const basePrice = Number(fd.get("basePrice"));
                const tier = String(fd.get("tier") || "") || undefined;
                setP((x) => ({ ...x, basePrice, tier: (tier as AdminPlayer["tier"]) ?? x.tier }));
                patch({ action: "update", basePrice, tier, fields: { position: fd.get("position"), place: fd.get("place"), fullname: fd.get("fullname"), foot: fd.get("foot") || undefined } }, "Details saved");
              }}
            >
              <Field label="Name"><Input name="fullname" defaultValue={p.fullname} onChange={(e) => setP({ ...p, fullname: e.target.value })} /></Field>
              <Field label="Place"><Input name="place" defaultValue={p.place} onChange={(e) => setP({ ...p, place: e.target.value })} /></Field>
              <Field label="Position">
                <Select name="position" defaultValue={p.position} onChange={(e) => setP({ ...p, position: e.target.value })}>
                  {Object.values(POSITION_THEMES).map((t) => <option key={t.code}>{t.label}</option>)}
                </Select>
              </Field>
              <Field label="Foot">
                <Select name="foot" defaultValue={p.foot ?? ""} onChange={(e) => setP({ ...p, foot: (e.target.value || null) as AdminPlayer["foot"] })}>
                  <option value="">—</option><option>Right</option><option>Left</option><option>Both</option>
                </Select>
              </Field>
              <Field label="Base price ₹"><Input name="basePrice" type="number" min={0} step={500} defaultValue={p.basePrice ?? ""} onChange={(e) => setP({ ...p, basePrice: Number(e.target.value) })} /></Field>
              <Field label="Tier">
                <Select name="tier" defaultValue={p.tier ?? ""}>
                  <option value="">—</option><option value="marquee">Marquee</option><option value="A">A</option><option value="B">B</option><option value="C">C</option>
                </Select>
              </Field>
              <div className="col-span-2"><SmallButton type="submit" tone="primary">Save details</SmallButton></div>
            </form>
            <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-white/10 pt-3 text-xs text-cream/60">
              <div><dt className="uppercase">Phone</dt><dd className="text-cream"><a href={`tel:${p.phone}`}>{p.phone}</a></dd></div>
              <div><dt className="uppercase">Email</dt><dd className="truncate text-cream">{p.email}</dd></div>
              <div><dt className="uppercase">Previous team</dt><dd className="text-cream">{p.prevTeam ?? "—"}</dd></div>
              <div><dt className="uppercase">Registered</dt><dd className="text-cream">{p.createdAt ? new Date(p.createdAt).toLocaleDateString("en-IN") : "—"}</dd></div>
            </dl>
          </Panel>
        </div>
      </div>
    </div>
  );
}
