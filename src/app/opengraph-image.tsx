import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";
export const alt = "Red Star Liigassa · Anthoor Football League";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Branded 1200×630 link preview (WhatsApp, Facebook, X, Google Discover). */
export default async function OpenGraphImage() {
  const logo = `data:image/png;base64,${(await readFile(path.join(process.cwd(), "public", "Ligassalogopng.png"))).toString("base64")}`;
  const strip = { background: "#f4ecd6", color: "#111", padding: "4px 30px", fontWeight: 900, display: "flex" } as const;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#0b0b0b", position: "relative", fontFamily: "sans-serif" }}>
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 760, display: "flex", background: "linear-gradient(135deg, #d8283f, #5a0512)" }} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo} width={420} height={420} alt="" style={{ position: "absolute", right: 70, top: 105, opacity: 0.95 }} />
        <div style={{ position: "absolute", left: 64, top: 70, display: "flex", flexDirection: "column", color: "#fff4d6" }}>
          <div style={{ fontSize: 24, letterSpacing: 8, color: "#e9b949", display: "flex", alignItems: "center", gap: 8 }}><svg width="22" height="22" viewBox="0 0 24 24"><path d="M12 2l2.9 6.9 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 21.2l1.6-7L2 9.5l7.1-.6z" fill="#e9b949" /></svg><svg width="22" height="22" viewBox="0 0 24 24"><path d="M12 2l2.9 6.9 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 21.2l1.6-7L2 9.5l7.1-.6z" fill="#e9b949" /></svg><svg width="22" height="22" viewBox="0 0 24 24"><path d="M12 2l2.9 6.9 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 21.2l1.6-7L2 9.5l7.1-.6z" fill="#e9b949" /></svg><span style={{ marginLeft: 10 }}>ANTHOOR FOOTBALL LEAGUE</span></div>
          <div style={{ ...strip, fontSize: 96, marginTop: 28, transform: "rotate(-1.5deg)" }}>RED STAR</div>
          <div style={{ ...strip, fontSize: 120, marginTop: 14, background: "#111", color: "#e9b949", transform: "rotate(-1deg)" }}>LIIGASSA</div>
          <div style={{ fontSize: 30, marginTop: 34, display: "flex" }}>Season 3 · Live player auction · Fixtures · Stats</div>
          <div style={{ fontSize: 22, marginTop: 12, color: "#e9b949", letterSpacing: 4, display: "flex" }}>LIIGASSA.ONLINE</div>
        </div>
      </div>
    ),
    size,
  );
}
