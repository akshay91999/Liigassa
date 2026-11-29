import Image from "next/image";

/** "RED STAR LIIGASSA · Anthoor Football League" lockup with trophy mark. */
export function LiigassaLogo({
  className = "",
  color = "#fff6dc",
  season,
}: {
  className?: string;
  color?: string;
  season?: string;
}) {
  return (
    <svg
      viewBox="0 0 300 60"
      className={className}
      role="img"
      aria-label="Red Star Liigassa, Anthoor Football League"
    >
      <path d="M6 6h26v10q0 14-13 16-13-2-13-16z M12 34h14v6h6v6H6v-6h6z" fill={color} />
      <path d="M19 10l1.8 3.8 4.2.4-3.2 2.8.9 4.1-3.7-2.2-3.7 2.2.9-4.1-3.2-2.8 4.2-.4z" fill="#c8102e" />
      <text x="42" y="20" fontFamily="var(--font-oswald)" fontSize="15" fill={color} letterSpacing="2">
        RED STAR
      </text>
      <text x="42" y="43" fontFamily="var(--font-anton)" fontSize="24" fill={color} letterSpacing="2">
        LIIGASSA
      </text>
      <text x="42" y="56" fontFamily="var(--font-oswald)" fontSize="8" fill={color} letterSpacing="1.3">
        ANTHOOR FOOTBALL LEAGUE{season ? ` · ${season}` : ""}
      </text>
    </svg>
  );
}

/** Faded Red Star Thaliyil crest used as a background watermark. */
export function CrestWatermark({ className = "", opacity = 0.18 }: { className?: string; opacity?: number }) {
  return (
    <Image
      src="/Ligassalogopng.png"
      alt=""
      aria-hidden
      width={480}
      height={480}
      className={`pointer-events-none select-none mix-blend-luminosity ${className}`}
      style={{ opacity }}
    />
  );
}

/** Hand-drawn scribble accent. */
export function Scribble({ className = "", color = "#e9b949" }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 200 100" className={`pointer-events-none ${className}`} aria-hidden>
      <path
        d="M8 50 C40 0 60 90 90 30 S140 80 160 20 S190 60 196 40 M20 72 C60 20 90 100 120 40 S170 70 190 22"
        stroke={color}
        strokeWidth="2.4"
        fill="none"
      />
    </svg>
  );
}

/** Crossed brush strokes (bottom-left corner on posters). */
export function BrushNet({ className = "", color = "#0d0d0d" }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 200 120" className={`pointer-events-none ${className}`} aria-hidden>
      <path
        d="M-5 30 Q40 10 90 40 T200 30 M-5 58 Q60 38 110 72 T210 60 M-5 84 Q50 66 100 98 T200 92 M22 0 L58 120 M70 0 L92 120"
        stroke={color}
        strokeWidth="3"
        fill="none"
      />
    </svg>
  );
}

/** Hand-drawn arrow. */
export function DrawnArrow({ className = "", color = "#fff6dc" }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={`pointer-events-none ${className}`} aria-hidden>
      <path
        d="M20 4 Q30 50 62 80 M62 80 L40 76 M62 80 L60 58"
        stroke={color}
        strokeWidth="7"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}
