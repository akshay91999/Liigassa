"use client";

import Link from "next/link";
import { animate, useInView, useMotionValue, useTransform, motion } from "framer-motion";
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";

/* ───────────── Button ───────────── */

type Variant = "primary" | "gold" | "ghost" | "dark";
const VARIANTS: Record<Variant, string> = {
  primary: "bg-crimson text-white hover:bg-[#e0213f] shadow-[0_6px_0_#6e0717] active:translate-y-[3px] active:shadow-[0_3px_0_#6e0717]",
  gold: "bg-gold text-ink hover:bg-[#f3c868] shadow-[0_6px_0_#8a5a12] active:translate-y-[3px] active:shadow-[0_3px_0_#8a5a12]",
  ghost: "border border-cream/70 text-cream hover:bg-cream hover:text-ink",
  dark: "bg-ink-2 text-cream border border-white/10 hover:border-gold/60",
};

export function Button({
  variant = "primary",
  href,
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; href?: string; children: ReactNode }) {
  const cls = `inline-flex items-center justify-center gap-2 px-6 py-3 font-display text-sm tracking-[0.15em] uppercase transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${className}`;
  if (href) {
    return (
      <Link href={href} className={cls}>
        {children}
      </Link>
    );
  }
  return (
    <button className={cls} {...rest}>
      {children}
    </button>
  );
}

/* ───────────── Badge ───────────── */

export function Badge({
  children,
  color = "#e9b949",
  solid = false,
  className = "",
}: {
  children: ReactNode;
  color?: string;
  solid?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 font-cond text-[11px] tracking-[0.18em] uppercase ${className}`}
      style={
        solid
          ? { background: color, color: "#0b0b0b" }
          : { color, border: `1px solid ${color}66`, background: `${color}1a` }
      }
    >
      {children}
    </span>
  );
}

export function LiveDot({ label = "LIVE" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 bg-crimson px-3 py-1 font-cond text-[11px] tracking-[0.2em] text-white">
      <span className="inline-block h-2 w-2 animate-pulse-dot rounded-full bg-white" />
      {label}
    </span>
  );
}

/* ───────────── Count-up number ───────────── */

export function CountUp({ to, duration = 1.4, prefix = "", className = "" }: { to: number; duration?: number; prefix?: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const mv = useMotionValue(0);
  const rounded = useTransform(mv, (v) => `${prefix}${Math.round(v).toLocaleString("en-IN")}`);
  useEffect(() => {
    if (!inView) return;
    const controls = animate(mv, to, { duration, ease: "easeOut" });
    return () => controls.stop();
  }, [inView, to, duration, mv]);
  return (
    <motion.span ref={ref} className={className}>
      {rounded}
    </motion.span>
  );
}

export function StatTile({ label, value, accent = "#e9b949" }: { label: string; value: number | string; accent?: string }) {
  return (
    <div className="relative overflow-hidden border border-white/10 bg-ink-2 p-4">
      <span className="absolute inset-x-0 top-0 h-[3px]" style={{ background: accent }} />
      <p className="font-cond text-[11px] tracking-[0.25em] text-muted uppercase">{label}</p>
      <p className="mt-1 font-display text-4xl text-cream">
        {typeof value === "number" ? <CountUp to={value} /> : value}
      </p>
    </div>
  );
}

/* ───────────── Countdown ───────────── */

function diffParts(target: number) {
  const ms = Math.max(0, target - Date.now());
  return {
    done: ms === 0,
    d: Math.floor(ms / 86400000),
    h: Math.floor((ms % 86400000) / 3600000),
    m: Math.floor((ms % 3600000) / 60000),
    s: Math.floor((ms % 60000) / 1000),
  };
}

export function Countdown({ to, className = "" }: { to: string | Date; className?: string }) {
  const target = new Date(to).getTime();
  const [parts, setParts] = useState<ReturnType<typeof diffParts> | null>(null);
  useEffect(() => {
    const tick = () => setParts(diffParts(target));
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [target]);
  const cells: [string, number | undefined][] = [
    ["Days", parts?.d],
    ["Hrs", parts?.h],
    ["Min", parts?.m],
    ["Sec", parts?.s],
  ];
  return (
    <div className={`flex gap-2 ${className}`} aria-live="off">
      {cells.map(([label, v]) => (
        <div key={label} className="min-w-16 border border-gold/30 bg-ink/70 px-2 py-2 text-center backdrop-blur">
          <p className="font-display text-3xl text-gold tabular-nums">{v === undefined ? "--" : String(v).padStart(2, "0")}</p>
          <p className="font-cond text-[10px] tracking-[0.25em] text-cream/70 uppercase">{label}</p>
        </div>
      ))}
    </div>
  );
}

/* ───────────── Skeleton ───────────── */

export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div className={`relative overflow-hidden bg-ink-3 ${className}`}>
      <div className="shine-sweep" />
    </div>
  );
}

/* ───────────── Floodlight beams ───────────── */

export function Floodlights({ className = "" }: { className?: string }) {
  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden>
      <div className="absolute -top-10 left-[6%] h-[520px] w-48 origin-top animate-sway bg-gradient-to-b from-[#fffae1]/30 to-transparent blur-2xl" />
      <div className="absolute -top-10 right-[6%] h-[520px] w-48 origin-top animate-sway bg-gradient-to-b from-[#fffae1]/30 to-transparent blur-2xl [animation-delay:-3.5s]" />
    </div>
  );
}
