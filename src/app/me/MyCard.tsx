"use client";

import { readJson, statusMessage } from "@/lib/api-client";

import { useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, Download, Gavel, Loader2, Upload, XCircle } from "lucide-react";
import AuctionCard from "@/Components/cards/AuctionCard";
import TornTitle from "@/Components/ui/TornTitle";
import { Button } from "@/Components/ui/primitives";
import { useToast } from "@/Components/ui/Toast";
import { cardFilename, cardToPng, downloadDataUrl } from "@/lib/cardExport";
import { makeCutout, WARNING_TEXT } from "@/lib/photo/cutout";
import { compressImage, extFor } from "@/lib/photo/compress";
import { IMAGE_TYPES } from "@/lib/validation/player";
import type { AdminPlayer } from "@/lib/serialize";

type MyPlayer = Omit<AdminPlayer, "email" | "phone">;

const STATUS = {
  pending: { Icon: Clock, color: "#e9b949", title: "Waiting for approval", text: "The organisers are reviewing your registration. You'll get an email once it's approved." },
  approved: { Icon: CheckCircle2, color: "#2fd18a", title: "Approved: you're in the auction pool", text: "Your card will appear on the big screen when it's your turn. Share it with your friends." },
  in_pool: { Icon: Gavel, color: "#3d8bff", title: "In the auction queue", text: "You're lined up for the auction. Follow it live." },
  sold: { Icon: CheckCircle2, color: "#c8102e", title: "Sold!", text: "Congratulations, you've been signed." },
  unsold: { Icon: Clock, color: "#a8a29a", title: "Unsold this round", text: "Unsold players can come back in a later round. Keep an eye on the auction." },
  rejected: { Icon: XCircle, color: "#ff8a9a", title: "Not approved", text: "Fix the issue below and upload a new photo to send it back for review." },
} as const;

export default function MyCard({ player, teamName }: { player: MyPlayer; teamName: string | null }) {
  const toast = useToast();
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [image, setImage] = useState(player.image);
  const st = STATUS[player.status as keyof typeof STATUS] ?? STATUS.pending;
  const canEdit = player.status === "pending" || player.status === "rejected";

  async function onPhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) { toast("Use a JPG, PNG or WebP photo", "error"); return; }
    setBusy(true);
    try {
      const r = await makeCutout(file);
      r.warnings.forEach((w) => toast(WARNING_TEXT[w], "info"));
      const fd = new FormData();
      fd.append("image", await compressImage(file, { name: "original.jpg" }));
      fd.append("cutout", new File([r.blob], `cutout.${extFor(r.blob)}`, { type: r.blob.type }));
      const res = await fetch("/api/me/photo", { method: "POST", body: fd });
      const data = await readJson(res);
      if (!res.ok) throw new Error(data.error ?? statusMessage(res.status));
      setImage(data.image);
      toast("Photo updated", "success");
      router.refresh();
    } catch (err) { toast((err as Error).message, "error"); }
    finally { setBusy(false); }
  }

  async function download() {
    if (!ref.current) return;
    try { downloadDataUrl(await cardToPng(ref.current), cardFilename(player.regNo, player.fullname)); }
    catch { toast("Couldn't create the image. Try again.", "error"); }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/");
    router.refresh();
  }

  return (
    <section className="min-h-screen px-4 pt-28 pb-16">
      <div className="mx-auto max-w-5xl">
        <TornTitle eyebrow={`Reg no. ${player.regNo ?? "—"}`} title={`Hi, ${player.fullname.split(" ")[0]}`} />

        <div className="mt-8 flex gap-4 border-l-4 bg-ink-2 p-5" style={{ borderColor: st.color }}>
          <st.Icon className="mt-1 shrink-0" style={{ color: st.color }} />
          <div>
            <p className="font-display text-xl tracking-wide uppercase" style={{ color: st.color }}>{st.title}</p>
            <p className="mt-1 text-sm text-cream/70">{st.text}</p>
            {player.status === "rejected" && player.rejectionReason && <p className="mt-2 border-l-2 border-gold pl-3 text-sm">{player.rejectionReason}</p>}
          </div>
        </div>

        <div className="mt-8">
          <AuctionCard
            ref={ref}
            player={{ ...player, image }}
            state={player.status === "sold" ? "sold" : player.status === "pending" || player.status === "rejected" ? "pending" : "approved"}
            soldTo={teamName}
          />
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          {player.status !== "pending" && player.status !== "rejected" && <Button variant="gold" onClick={download}><Download size={16} />Download card</Button>}
          {canEdit && (
            <label className={`inline-flex cursor-pointer items-center gap-2 border border-cream/70 px-6 py-3 font-display text-sm tracking-[0.15em] uppercase hover:bg-cream hover:text-ink ${busy ? "pointer-events-none opacity-50" : ""}`}>
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />} {busy ? "Processing…" : "Change photo"}
              <input type="file" accept={IMAGE_TYPES.join(",")} className="sr-only" onChange={onPhoto} />
            </label>
          )}
          <Button href="/auction" variant="dark"><Gavel size={16} />Watch auction</Button>
          <Button onClick={logout} variant="ghost">Sign out</Button>
        </div>
      </div>
    </section>
  );
}
