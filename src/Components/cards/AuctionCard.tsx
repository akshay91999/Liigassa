"use client";

import { forwardRef, type CSSProperties } from "react";
import { themeFor } from "@/lib/positions";
import { cld } from "@/lib/img";
import { ageFromDob } from "@/lib/age";
import type { PhotoTransform } from "@/lib/constants";

export type CardState = "pending" | "approved" | "on_block" | "sold" | "unsold";

export interface CardPlayer {
  fullname: string;
  position: string;
  dob?: string;
  age?: number | null;
  place: string;
  regNo?: string | null;
  foot?: string | null;
  basePrice?: number | null;
  soldPrice?: number | null;
  /** Background-removed, face-normalised PNG (4:5). Falls back to original photo. */
  image?: string | null;
  photoTransform?: PhotoTransform | null;
}

const inr = (n?: number | null, empty = "—") => (n == null ? empty : `₹${n.toLocaleString("en-IN")}`);

/**
 * Text size (cqw) that fits `text` inside a strip `widthCqw` wide.
 * The distressed face averages ~0.74em per uppercase glyph.
 */
function fitSize(text: string, widthCqw: number, max: number) {
  return Math.min(max, widthCqw / (Math.max(4, text.length) * 0.74));
}

/**
 * Season 3 auction card, 16:9. Sized entirely in container-query units so the
 * same markup renders as a grid thumbnail, the live-auction hero, or a 2000px export.
 */
const AuctionCard = forwardRef<HTMLDivElement, {
  player: CardPlayer;
  state?: CardState;
  soldTo?: string | null;
  season?: string;
  animate?: boolean;
  /** "thumb" for grids: a smaller photo that loads when scrolled near. "full" (default) for big cards and downloads. */
  photo?: "thumb" | "full";
  /** Load the photo straight away even as a thumb (cards visible when the page opens). */
  priority?: boolean;
  className?: string;
}>(function AuctionCard({ player, state = "approved", soldTo, season = "SEASON 3", animate = true, photo = "full", priority = false, className = "" }, ref) {
  const t = themeFor(player.position);
  const age = player.age ?? (player.dob ? ageFromDob(player.dob) : null);
  const name = player.fullname.toUpperCase();
  const tf = player.photoTransform ?? { scale: 1, x: 0, y: 0, rotate: 0 };
  const anim = (name: string, delay = 0): CSSProperties =>
    animate ? { animation: `${name} .7s cubic-bezier(.2,.9,.3,1.15) ${delay}s both` } : {};

  const priceLabel = state === "sold" ? "SOLD FOR" : "BASE PRICE";
  const priceValue = state === "sold" ? inr(player.soldPrice) : inr(player.basePrice, "TBA");

  return (
    <div
      ref={ref}
      className={`relative aspect-[16/9] w-full overflow-hidden rounded-[1.2cqw] bg-[#0b0b0b] select-none ${className}`}
      style={{ containerType: "inline-size", fontFamily: "var(--font-oswald)" } as CSSProperties}
    >
      <style>{`
        @keyframes lgSlide{0%{transform:translateX(-6cqw);opacity:0}100%{opacity:1}}
        @keyframes lgRise{0%{transform:translateY(6cqw);opacity:0}100%{opacity:1}}
        @keyframes lgStamp{0%{transform:scale(2.5) rotate(-11deg);opacity:0}60%{transform:scale(.92) rotate(-11deg);opacity:1}100%{transform:rotate(-11deg);opacity:1}}
      `}</style>

      {/* right: black grunge with stadium glow */}
      <div className="absolute inset-0" style={{ background: "radial-gradient(70% 90% at 85% 40%,#2a2a2a,#0a0a0a 70%)" }} />
      <div className="grain absolute inset-0" />

      {/* phoenix emblem tinted per position */}
      <svg viewBox="0 0 400 225" className="absolute" style={{ right: "-2%", top: "-6%", width: "30%", opacity: 0.6 }} aria-hidden>
        <path d="M380 10 C300 30 250 80 260 150 C230 110 200 100 170 110 C220 60 300 20 380 10Z M370 60 C320 80 300 120 310 180 C290 150 270 140 250 145 C290 110 330 80 370 60Z" fill={t.deep} />
      </svg>

      {/* left: crumpled colour panel with torn edge */}
      <div
        className="crumple absolute inset-0"
        style={{
          clipPath: "polygon(0 0,57% 0,53% 14%,56% 28%,51% 42%,55% 56%,50% 70%,54% 84%,49% 100%,0 100%)",
          background: `radial-gradient(120% 90% at 25% 20%, ${t.panelFrom}, ${t.panelTo})`,
        }}
      />

      {/* crest watermark */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/Ligassalogopng.png"
        alt=""
        aria-hidden
        decoding="async"
        className="absolute"
        style={{ left: "1%", top: "22%", width: "31%", opacity: 0.26, transform: "rotate(-14deg)", mixBlendMode: "luminosity" }}
      />

      {/* logo lockup */}
      <svg viewBox="0 0 300 60" className="absolute z-[6]" style={{ left: "3%", top: "4.5%", width: "23%" }} aria-hidden>
        <path d="M6 6h26v10q0 14-13 16-13-2-13-16z M12 34h14v6h6v6H6v-6h6z" fill="#fff6dc" />
        <text x="42" y="20" fontSize="15" fill="#fff6dc" letterSpacing="2" fontFamily="var(--font-oswald)">RED STAR</text>
        <text x="42" y="43" fontFamily="var(--font-anton)" fontSize="24" fill="#fff6dc" letterSpacing="2">LIIGASSA</text>
        <text x="42" y="56" fontSize="8" fill="#fff6dc" letterSpacing="1.3" fontFamily="var(--font-oswald)">ANTHOOR FOOTBALL LEAGUE · {season}</text>
      </svg>

      {/* hand-drawn arrow, scribbles, brush net */}
      <svg viewBox="0 0 100 100" className="absolute z-[6]" style={{ left: "25%", top: 0, width: "8%" }} aria-hidden>
        <path d="M20 4 Q30 50 62 80 M62 80 L40 76 M62 80 L60 58" stroke="#fff6dc" strokeWidth="7" fill="none" strokeLinecap="round" />
      </svg>
      <svg viewBox="0 0 200 100" className="absolute z-[4]" style={{ left: "47%", top: "-1%", width: "22%" }} aria-hidden>
        <path d="M8 50 C40 0 60 90 90 30 S140 80 160 20 S190 60 196 40 M20 72 C60 20 90 100 120 40 S170 70 190 22" stroke={t.accent} strokeWidth="2.4" fill="none" />
      </svg>
      <svg viewBox="0 0 200 120" className="absolute z-[4]" style={{ left: 0, bottom: "-2%", width: "22%" }} aria-hidden>
        <path d="M-5 30 Q40 10 90 40 T200 30 M-5 58 Q60 38 110 72 T210 60 M-5 84 Q50 66 100 98 T200 92 M22 0 L58 120 M70 0 L92 120" stroke="#0d0d0d" strokeWidth="3" fill="none" />
      </svg>

      {/* reg no */}
      {player.regNo && (
        <p className="absolute z-[9] m-0 text-right" style={{ right: "2.5%", top: "4%", fontFamily: "var(--font-anton)", color: t.accent, fontSize: "3cqw", letterSpacing: ".3cqw" }}>
          #{player.regNo}
        </p>
      )}

      {/* player cut-out on position glow */}
      <div className="absolute z-[8]" style={{ right: 0, bottom: 0, width: "40%", height: "96%", ...(animate ? { animation: "lgRise .9s .15s ease-out both" } : {}) }}>
        <div className="absolute" style={{ inset: "8% 0 0 8%", background: `radial-gradient(50% 50% at 55% 45%, ${t.accent}88, transparent 70%)` }} />
        {player.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cld(player.image, photo === "thumb" ? 640 : 1000)}
            alt={player.fullname}
            crossOrigin="anonymous"
            decoding="async"
            loading={photo === "thumb" && !priority ? "lazy" : "eager"}
            fetchPriority={priority ? "high" : undefined}
            draggable={false}
            className="absolute bottom-0 left-1/2 h-full w-auto max-w-none object-contain object-bottom"
            style={{
              transform: `translateX(calc(-50% + ${tf.x}%)) translateY(${tf.y}%) scale(${tf.scale}) rotate(${tf.rotate}deg)`,
              transformOrigin: "50% 100%",
              filter: `drop-shadow(-0.4cqw 0 0 ${t.accent}aa) drop-shadow(0 1cqw 2cqw rgba(0,0,0,.6))`,
              // soft bottom and side edges, so any straight cut in a photo blends into the card
              maskImage: "linear-gradient(to bottom, #000 82%, transparent 100%), linear-gradient(to right, transparent 0%, #000 7%, #000 93%, transparent 100%)",
              WebkitMaskImage: "linear-gradient(to bottom, #000 82%, transparent 100%), linear-gradient(to right, transparent 0%, #000 7%, #000 93%, transparent 100%)",
              maskComposite: "intersect",
              WebkitMaskComposite: "source-in",
            }}
          />
        ) : (
          <svg viewBox="0 0 300 330" preserveAspectRatio="xMidYMax meet" className="absolute inset-0 h-full w-full" aria-hidden>
            <ellipse cx="168" cy="74" rx="40" ry="47" fill="#2a2a2a" />
            <path d="M58 330 Q60 182 110 144 Q140 128 168 132 Q196 128 226 144 Q276 182 280 330Z" fill="#1d1d1d" />
            <path d="M58 330 Q60 182 110 144" stroke={t.accent} strokeWidth="3" fill="none" />
          </svg>
        )}
      </div>

      {/* NAME strip */}
      <div
        className="grid-paper absolute z-[5] flex items-center"
        style={{
          left: "31%", right: "32%", top: "19%", height: "20%", padding: "0 2.5cqw", overflow: "hidden", backgroundSize: "2.2cqw 2.2cqw",
          clipPath: "polygon(0 8%,10% 0,28% 6%,50% 0,72% 5%,90% 0,100% 6%,98% 50%,100% 94%,82% 100%,56% 94%,30% 100%,10% 95%,0 100%,2% 50%)",
          ...anim("lgSlide"),
        }}
      >
        <span style={{ fontFamily: "var(--font-dirt)", color: "#0d0d0d", lineHeight: 1, whiteSpace: "nowrap", fontSize: `${fitSize(name, 32, 7.4)}cqw` }}>{name}</span>
      </div>

      {/* POSITION strip */}
      <div
        className="grid-paper absolute z-[5] flex items-center"
        style={{
          left: "29%", right: "34%", top: "42%", height: "18%", padding: "0 2.5cqw", overflow: "hidden", backgroundSize: "2.2cqw 2.2cqw",
          clipPath: "polygon(0 4%,16% 0,36% 6%,56% 0,76% 5%,100% 0,97% 50%,100% 100%,70% 94%,44% 100%,20% 94%,0 100%,3% 50%)",
          ...anim("lgSlide", 0.15),
        }}
      >
        <span style={{ fontFamily: "var(--font-dirt)", color: "#0d0d0d", lineHeight: 1, whiteSpace: "nowrap", fontSize: `${fitSize(t.label, 32, 5.6)}cqw` }}>{t.label.toUpperCase()}</span>
      </div>

      {/* stats row */}
      <div className="absolute z-[9] flex" style={{ left: "31%", top: "64%", width: "37%", gap: "1.2cqw", ...anim("lgSlide", 0.3) }}>
        <div style={{ flex: 1, background: "#f5f2ea", padding: ".8cqw 1.4cqw", transform: "rotate(-1.5deg)" }}>
          <p style={{ margin: 0, fontSize: "1.4cqw", letterSpacing: ".3cqw", color: "#555" }}>AGE</p>
          <p style={{ margin: 0, fontFamily: "var(--font-dirt)", color: "#0d0d0d", fontSize: "4.2cqw", lineHeight: 1 }}>{age ?? "—"}</p>
        </div>
        <div style={{ flex: 1.5, background: "#0d0d0d", border: `.25cqw solid ${t.accent}`, padding: ".8cqw 1.4cqw", transform: "rotate(1deg)", minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: "1.4cqw", letterSpacing: ".3cqw", color: t.accent }}>PLACE</p>
          <p style={{ margin: 0, fontFamily: "var(--font-anton)", color: "#fff6dc", fontSize: "2.8cqw", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{player.place.toUpperCase()}</p>
        </div>
        <div style={{ flex: 1.6, background: t.accent, padding: ".8cqw 1.4cqw", transform: "rotate(-1deg)" }}>
          <p style={{ margin: 0, fontSize: "1.4cqw", letterSpacing: ".3cqw", color: "#0d0d0d" }}>{priceLabel}</p>
          <p style={{ margin: 0, fontFamily: "var(--font-anton)", color: "#0d0d0d", fontSize: "2.8cqw" }}>{priceValue}</p>
        </div>
      </div>

      {/* chips */}
      <div className="absolute z-[9] flex" style={{ left: "31%", top: "86%", gap: "1cqw" }}>
        {player.foot && (
          <span style={{ background: "#0d0d0d", color: t.accent, fontSize: "1.5cqw", letterSpacing: ".3cqw", padding: ".5cqw 1.2cqw" }}>
            {player.foot.toUpperCase()} FOOT
          </span>
        )}
        {state === "pending" ? (
          <span style={{ background: "#fff6dc", color: "#0d0d0d", fontSize: "1.5cqw", letterSpacing: ".3cqw", padding: ".5cqw 1.2cqw" }}>AWAITING APPROVAL</span>
        ) : (
          <span style={{ background: "#0d0d0d", color: t.accent, fontSize: "1.5cqw", letterSpacing: ".3cqw", padding: ".5cqw 1.2cqw" }}>★ ★ ★</span>
        )}
      </div>

      {/* SOLD / UNSOLD stamp */}
      {(state === "sold" || state === "unsold") && (
        <div
          className="absolute z-[18] text-center"
          style={{
            left: "50%", top: "26%",
            border: `.6cqw solid ${state === "sold" ? "#c8102e" : "#555"}`,
            background: "rgba(245,242,234,.94)", padding: ".6cqw 2.4cqw",
            ...(animate ? { animation: "lgStamp .9s ease-out both" } : { transform: "rotate(-11deg)" }),
          }}
        >
          <p style={{ margin: 0, fontFamily: "var(--font-anton)", color: state === "sold" ? "#c8102e" : "#444", fontSize: "8cqw", lineHeight: 1, letterSpacing: ".6cqw" }}>
            {state === "sold" ? "SOLD" : "UNSOLD"}
          </p>
          {state === "sold" && soldTo && (
            <p style={{ margin: 0, fontSize: "1.8cqw", letterSpacing: ".3cqw", color: "#111" }}>{soldTo.toUpperCase()}</p>
          )}
        </div>
      )}

      {/* light sweep + foil frame */}
      <div className="shine-sweep z-[16]" />
      <div className="foil-frame z-[20]" style={{ "--foil-a": t.accent, "--foil-b": t.deep } as CSSProperties} />
    </div>
  );
});

export default AuctionCard;
