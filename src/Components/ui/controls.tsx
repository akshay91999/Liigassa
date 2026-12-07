"use client";

/** Plain themed text controls (no third-party UI library), shared by forms and dialogs. */
import { forwardRef, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/* ───────────── field wrapper ───────────── */

/** Label + control + hint/error. Wraps in <label>, so clicking the label focuses the control. */
export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="font-cond text-[11px] tracking-[0.25em] text-muted uppercase">{label}</span>
      <div className="mt-1">{children}</div>
      {hint && !error && <span className="mt-1 block text-xs text-cream/40">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-[#ff8a9a]" role="alert">{error}</span>}
    </label>
  );
}

/* ───────────── text inputs ───────────── */

export const control =
  "w-full border border-white/15 bg-ink text-cream outline-none transition placeholder:text-cream/30 " +
  "hover:border-white/30 focus-visible:border-gold focus-visible:ring-2 focus-visible:ring-gold/25 " +
  "disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-[#ff8a9a]";
export const sizes = { sm: "h-8 px-2.5 text-xs", md: "h-[38px] px-3 text-sm", lg: "h-12 px-4 text-base" };
export type ControlSize = keyof typeof sizes;

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { uiSize?: ControlSize }>(
  function Input({ className = "", uiSize = "md", ...props }, ref) {
    return <input ref={ref} {...props} className={cx(control, sizes[uiSize], className)} />;
  }
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className = "", ...props }, ref) {
    return <textarea ref={ref} {...props} className={cx(control, "min-h-24 px-3 py-2 text-sm leading-relaxed", className)} />;
  }
);

