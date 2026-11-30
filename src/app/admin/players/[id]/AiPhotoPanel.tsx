"use client";

import { useMemo, useState, type ChangeEvent } from "react";
import { Check, ClipboardCopy, Download, ExternalLink, Loader2, Pencil, Sparkles, Undo2, Upload, X } from "lucide-react";
import { Panel, SmallButton } from "@/Components/admin/fields";
import { useToast } from "@/Components/ui/Toast";
import { promptForPlayer } from "@/lib/ai/prompt";
import { IMAGE_TYPES } from "@/lib/validation/player";

const GEMINI_URL = "https://gemini.google.com/app";

/** Re-encode any image as PNG: the only image type browsers reliably allow on the clipboard. */
async function toPng(blob: Blob): Promise<Blob> {
  if (blob.type === "image/png") return blob;
  const bmp = await createImageBitmap(blob);
  const c = document.createElement("canvas");
  c.width = bmp.width;
  c.height = bmp.height;
  c.getContext("2d")!.drawImage(bmp, 0, 0);
  bmp.close();
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("PNG encode failed"))), "image/png"));
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="relative border-l border-white/10 pb-4 pl-6 last:pb-0">
      <span className="absolute top-0 -left-3 grid h-6 w-6 place-items-center rounded-full bg-crimson font-display text-xs text-white">{n}</span>
      <p className="font-cond text-xs tracking-[0.2em] text-cream uppercase">{title}</p>
      <div className="mt-2">{children}</div>
    </li>
  );
}

export default function AiPhotoPanel(props: {
  player: { position: string; status: string; original: string; fullname: string; regNo: string | null };
  team: { name: string; primaryColor: string } | null;
  api: { configured: boolean; maxPerPlayer: number } | null;
  aiCount: number;
  busy: string | null;
  hasBackup: boolean;
  aiImage: string | null;
  aiReady: boolean;
  onGenerate: (kit: "league" | "team") => void;
  onUploadResult: (file: File) => void;
  onAdopt: () => void;
  onDiscard: () => void;
  onRevert: () => void;
}) {
  const { player, team, api, aiCount, busy } = props;
  const toast = useToast();
  const sold = player.status === "sold" && !!team;
  const [kit, setKit] = useState<"league" | "team">(sold ? "team" : "league");
  const defaultPrompt = useMemo(() => promptForPlayer({ position: player.position, kit, team }), [player.position, kit, team]);
  const [edited, setEdited] = useState<{ kit: string; text: string } | null>(null);
  const [editing, setEditing] = useState(false);
  const prompt = edited && edited.kit === kit ? edited.text : defaultPrompt;

  async function copyPhoto() {
    try {
      const blob = await (await fetch(player.original, { mode: "cors" })).blob();
      await navigator.clipboard.write([new ClipboardItem({ "image/png": toPng(blob) })]);
      toast("Photo copied. Paste it into Gemini with Ctrl+V", "success");
    } catch {
      toast("Your browser blocked copying the image. Use Download photo instead", "info");
    }
  }

  async function downloadPhoto() {
    try {
      const blob = await (await fetch(player.original, { mode: "cors" })).blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${player.regNo ?? "player"}-${player.fullname.replace(/\s+/g, "-").toLowerCase()}.jpg`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      window.open(player.original, "_blank", "noopener");
    }
  }

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      toast("Prompt copied. Paste it into Gemini", "success");
    } catch {
      toast("Couldn't copy. Select the prompt text and copy it manually", "info");
    }
  }

  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!IMAGE_TYPES.includes(f.type)) { toast("Use a JPG, PNG or WebP image", "error"); return; }
    props.onUploadResult(f);
  }

  const working = busy === "ai-league" || busy === "ai-team" || busy === "ai-cut";

  return (
    <Panel title="AI card photo">
      <p className="text-xs text-cream/60">
        Turn the player&apos;s photo into a standing shot in a plain jersey using Google Gemini, then bring it back here. Nothing changes on the card until you click <b>Use AI photo</b>.
      </p>

      {sold && (
        <div className="mt-3 flex gap-2" role="radiogroup" aria-label="Kit">
          {(["league", "team"] as const).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={kit === k} onClick={() => setKit(k)}
              className={`px-3 py-1 font-cond text-xs tracking-[0.15em] uppercase ${kit === k ? "bg-gold text-ink" : "bg-ink text-cream/70"}`}>
              {k === "league" ? `League kit (${player.position})` : `Team kit (${team!.name})`}
            </button>
          ))}
        </div>
      )}

      <ol className="mt-4 ml-3">
        <Step n={1} title="Copy the player's photo">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={player.original} alt={`Original photo of ${player.fullname}`} className="h-16 w-16 border border-white/10 object-cover object-top" />
            <div className="flex flex-wrap gap-2">
              <SmallButton onClick={copyPhoto}><ClipboardCopy size={12} className="inline" /> Copy photo</SmallButton>
              <SmallButton onClick={downloadPhoto}><Download size={12} className="inline" /> Download photo</SmallButton>
            </div>
          </div>
        </Step>

        <Step n={2} title={`Copy the prompt · ${kit === "team" ? "team kit" : `${player.position} kit`}`}>
          <textarea
            value={prompt}
            readOnly={!editing}
            onChange={(e) => setEdited({ kit, text: e.target.value })}
            rows={7}
            aria-label="Prompt for Gemini"
            className={`w-full resize-y border bg-ink px-3 py-2 font-mono text-[11px] leading-relaxed text-cream/80 outline-none ${editing ? "border-gold" : "border-white/10"}`}
          />
          <div className="mt-2 flex flex-wrap gap-2">
            <SmallButton tone="gold" onClick={copyPrompt}><ClipboardCopy size={12} className="inline" /> Copy prompt</SmallButton>
            <SmallButton onClick={() => setEditing((v) => !v)}><Pencil size={12} className="inline" /> {editing ? "Done editing" : "Edit"}</SmallButton>
            {edited && edited.kit === kit && <SmallButton onClick={() => setEdited(null)}>Reset prompt</SmallButton>}
          </div>
        </Step>

        <Step n={3} title="Generate in Gemini">
          <a href={GEMINI_URL} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 bg-crimson px-3 py-1.5 font-cond text-xs tracking-[0.15em] text-white uppercase hover:bg-[#e0213f]">
            <ExternalLink size={12} /> Open Gemini
          </a>
          <p className="mt-2 text-[11px] text-cream/50">Paste the photo, then the prompt, and send. When you like the result, download the image.</p>
        </Step>

        <Step n={4} title="Upload the Gemini result">
          <label className={`inline-flex cursor-pointer items-center gap-1.5 border border-white/20 px-3 py-1.5 font-cond text-xs tracking-[0.15em] uppercase hover:border-white/50 ${busy ? "pointer-events-none opacity-40" : ""}`}>
            {busy === "ai-cut" ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />} Upload Gemini result
            <input type="file" accept={IMAGE_TYPES.join(",")} className="sr-only" onChange={onFile} />
          </label>
          <p className="mt-2 text-[11px] text-cream/50">The background is removed and the player is lined up on the card automatically.</p>
        </Step>
      </ol>

      {working && <p className="mt-3 text-xs text-gold">{busy === "ai-cut" ? "Cutting out the photo…" : "Generating… this can take up to a minute."}</p>}

      {props.aiImage && (
        <div className="mt-4 flex gap-3 border-t border-white/10 pt-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={props.aiImage} alt="AI photo awaiting review" className="h-32 w-auto border border-white/10 bg-white/5 object-contain" />
          <div className="flex flex-col gap-2">
            <p className="text-xs text-cream/70">Previewing on the card. Check the face really looks like the player.</p>
            <SmallButton tone="primary" disabled={!props.aiReady || !!busy} onClick={props.onAdopt}><Check size={12} className="inline" /> Use AI photo</SmallButton>
            <SmallButton disabled={!!busy} onClick={props.onDiscard}><X size={12} className="inline" /> Discard</SmallButton>
          </div>
        </div>
      )}

      {props.hasBackup && (
        <div className="mt-3"><SmallButton onClick={props.onRevert} disabled={!!busy}><Undo2 size={12} className="inline" /> Back to original photo</SmallButton></div>
      )}

      {api?.configured && (
        <div className="mt-4 border-t border-white/10 pt-3">
          <p className="font-cond text-[11px] tracking-[0.2em] text-muted uppercase">Or generate automatically (Gemini API, paid)</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <SmallButton tone="gold" disabled={!!busy || aiCount >= api.maxPerPlayer || player.status === "pending" || player.status === "rejected"} onClick={() => props.onGenerate(kit)}>
              {busy === `ai-${kit}` ? <Loader2 size={12} className="inline animate-spin" /> : <Sparkles size={12} className="inline" />} Generate with this kit
            </SmallButton>
            <span className="text-[11px] text-cream/40">{aiCount} of {api.maxPerPlayer} used{player.status === "pending" ? " · approve the player first" : ""}</span>
          </div>
        </div>
      )}
    </Panel>
  );
}
