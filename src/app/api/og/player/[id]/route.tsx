import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { Types } from "mongoose";
import { connectDB } from "@/lib/mongodb";
import Player, { PUBLIC_STATUSES } from "@/models/Player";
import { Team } from "@/models/League";
import { themeFor } from "@/lib/positions";
import { ageFromDob } from "@/lib/validation/player";

export const runtime = "nodejs";

// Read from disk: fetching our own URL fails behind Vercel deployment protection and SSRF guards.
let logoDataUrl: Promise<string> | null = null;
function logo() {
  logoDataUrl ??= readFile(path.join(process.cwd(), "public", "Ligassalogopng.png")).then((b) => `data:image/png;base64,${b.toString("base64")}`);
  return logoDataUrl;
}

/** 1200×630 share image for WhatsApp / Instagram link previews (poster style, position colour). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) return new Response("Not found", { status: 404 });
  await connectDB();
  const p = await Player.findOne({ _id: id, status: { $in: PUBLIC_STATUSES } }).lean();
  if (!p) return new Response("Not found", { status: 404 });
  const team = p.status === "sold" && p.teamId ? await Team.findById(p.teamId).select("name").lean() : null;
  const t = themeFor(p.position);
  const logoSrc = await logo();
  const photo = p.cutout || p.image;
  const strip = { background: "#f5f2ea", color: "#0d0d0d", padding: "6px 28px", fontWeight: 900, letterSpacing: 2, display: "flex" } as const;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#0b0b0b", fontFamily: "sans-serif" }}>
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 680, display: "flex", background: `linear-gradient(135deg, ${t.panelFrom}, ${t.panelTo})` }} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoSrc} width={360} height={360} style={{ position: "absolute", left: 20, top: 180, opacity: 0.22, transform: "rotate(-14deg)" }} alt="" />
        <div style={{ position: "absolute", left: 48, top: 36, display: "flex", flexDirection: "column", color: "#fff6dc" }}>
          <div style={{ fontSize: 22, letterSpacing: 4 }}>RED STAR</div>
          <div style={{ fontSize: 40, fontWeight: 900, letterSpacing: 4 }}>LIIGASSA</div>
          <div style={{ fontSize: 14, letterSpacing: 2 }}>ANTHOOR FOOTBALL LEAGUE</div>
        </div>
        <div style={{ position: "absolute", right: 40, top: 30, color: t.accent, fontSize: 34, fontWeight: 900, display: "flex" }}>#{p.regNo ?? ""}</div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} height={600} style={{ position: "absolute", right: 30, bottom: 0, objectFit: "contain" }} alt="" />
        <div style={{ position: "absolute", left: 340, top: 170, display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ ...strip, fontSize: Math.min(84, Math.floor(900 / Math.max(6, p.fullname.length))), transform: "rotate(-1deg)" }}>{p.fullname.toUpperCase()}</div>
          <div style={{ ...strip, fontSize: 64, transform: "rotate(-0.5deg)" }}>{t.label.toUpperCase()}</div>
          <div style={{ display: "flex", gap: 14 }}>
            <div style={{ ...strip, fontSize: 40 }}>AGE {ageFromDob(p.dob) ?? ""}</div>
            <div style={{ display: "flex", background: t.accent, color: "#0d0d0d", fontSize: 34, fontWeight: 900, padding: "10px 22px" }}>
              {p.status === "sold" ? `SOLD ₹${(p.soldPrice ?? 0).toLocaleString("en-IN")}` : p.place.toUpperCase()}
            </div>
          </div>
          {team && <div style={{ display: "flex", color: "#fff6dc", fontSize: 30, letterSpacing: 3 }}>SIGNED BY {team.name.toUpperCase()}</div>}
        </div>
        <div style={{ position: "absolute", inset: 0, border: `8px solid ${t.accent}`, display: "flex" }} />
      </div>
    ),
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=600, s-maxage=3600" } }
  );
}
