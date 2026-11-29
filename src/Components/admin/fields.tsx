"use client";

import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

export function Field({ label, error, children, hint }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="font-cond text-[11px] tracking-[0.25em] text-muted uppercase">{label}</span>
      <div className="mt-1">{children}</div>
      {hint && !error && <span className="mt-1 block text-xs text-cream/40">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-[#ff8a9a]">{error}</span>}
    </label>
  );
}

const base = "w-full border border-white/15 bg-ink px-3 py-2 text-sm text-cream outline-none focus:border-gold";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${base} ${props.className ?? ""}`} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${base} ${props.className ?? ""}`} />;
}

export function Panel({ title, children, actions }: { title?: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="border border-white/10 bg-ink-2 p-5">
      {(title || actions) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="font-cond text-sm tracking-[0.25em] text-gold uppercase">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function SmallButton({
  children, onClick, tone = "default", type = "button", disabled,
}: { children: ReactNode; onClick?: () => void; tone?: "default" | "primary" | "danger" | "gold"; type?: "button" | "submit"; disabled?: boolean }) {
  const tones = {
    default: "border border-white/20 text-cream hover:border-white/50",
    primary: "bg-crimson text-white hover:bg-[#e0213f]",
    danger: "border border-crimson/60 text-[#ff8a9a] hover:bg-crimson hover:text-white",
    gold: "bg-gold text-ink hover:bg-[#f3c868]",
  };
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={`px-3 py-1.5 font-cond text-xs tracking-[0.15em] uppercase transition disabled:opacity-40 ${tones[tone]}`}>
      {children}
    </button>
  );
}
