"use client";

import type { ReactNode } from "react";

// Form controls come from the shared Radix-based kit.
export { Field, Input, Textarea, Select, DatePicker, DateTimePicker, Checkbox, Slider } from "@/Components/ui/form";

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
