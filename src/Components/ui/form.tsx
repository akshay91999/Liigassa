"use client";

/**
 * Liigassa form kit — Radix UI primitives + React DayPicker, styled to the
 * poster theme (ink surfaces, gold focus, Oswald labels). Use these instead of
 * native <select>, <input type="date">, checkboxes and window.confirm/prompt.
 */
import {
  createContext, forwardRef, useCallback, useContext, useId, useMemo, useRef, useState,
  type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes,
} from "react";
import { AlertDialog, Checkbox as RCheckbox, Popover, Select as RSelect, Slider as RSlider } from "radix-ui";
import { DayPicker } from "react-day-picker";
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Clock } from "lucide-react";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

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

const control =
  "w-full border border-white/15 bg-ink text-cream outline-none transition placeholder:text-cream/30 " +
  "hover:border-white/30 focus-visible:border-gold focus-visible:ring-2 focus-visible:ring-gold/25 " +
  "disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-[#ff8a9a]";
const sizes = { sm: "h-8 px-2.5 text-xs", md: "h-[38px] px-3 text-sm", lg: "h-12 px-4 text-base" };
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

/* ───────────── select ───────────── */

export interface Option {
  value: string;
  label: ReactNode;
  disabled?: boolean;
}

// Radix Select reserves "" for "no value", so empty options use a sentinel internally.
const EMPTY = "__lg_empty__";

export function Select({
  value, onValueChange, options, placeholder = "Choose", name, disabled, uiSize = "md", className = "", id, required, ...aria
}: {
  value: string;
  onValueChange: (v: string) => void;
  options: Option[];
  placeholder?: string;
  name?: string;
  disabled?: boolean;
  uiSize?: ControlSize;
  className?: string;
  id?: string;
  required?: boolean;
  "aria-label"?: string;
}) {
  return (
    <>
    <RSelect.Root
      value={value === "" ? EMPTY : value}
      onValueChange={(v) => onValueChange(v === EMPTY ? "" : v)}
      disabled={disabled}
      required={required}
    >
      <RSelect.Trigger id={id} aria-label={aria["aria-label"]} className={cx(control, sizes[uiSize], "inline-flex items-center justify-between gap-2 text-left data-[placeholder]:text-cream/40", className)}>
        <span className="truncate"><RSelect.Value placeholder={placeholder} /></span>
        <RSelect.Icon><ChevronDown size={14} className="shrink-0 text-gold" /></RSelect.Icon>
      </RSelect.Trigger>
      <RSelect.Portal>
        <RSelect.Content position="popper" sideOffset={4} className="z-[200] max-h-[min(360px,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)] overflow-hidden border border-gold/30 bg-ink-2 shadow-[0_18px_40px_rgba(0,0,0,.55)] data-[state=open]:animate-[lgPop_.12s_ease-out]">
          <RSelect.ScrollUpButton className="flex h-6 items-center justify-center text-gold"><ChevronUp size={14} /></RSelect.ScrollUpButton>
          <RSelect.Viewport className="p-1">
            {options.map((o) => (
              <RSelect.Item
                key={o.value || EMPTY}
                value={o.value === "" ? EMPTY : o.value}
                disabled={o.disabled}
                className="relative flex cursor-pointer items-center py-2 pr-3 pl-7 text-sm text-cream/85 outline-none select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 data-[highlighted]:bg-crimson data-[highlighted]:text-white data-[state=checked]:text-gold data-[state=checked]:data-[highlighted]:text-white"
              >
                <RSelect.ItemIndicator className="absolute left-2"><Check size={13} /></RSelect.ItemIndicator>
                <RSelect.ItemText>{o.label}</RSelect.ItemText>
              </RSelect.Item>
            ))}
          </RSelect.Viewport>
          <RSelect.ScrollDownButton className="flex h-6 items-center justify-center text-gold"><ChevronDown size={14} /></RSelect.ScrollDownButton>
        </RSelect.Content>
      </RSelect.Portal>
    </RSelect.Root>
    {/* Submit the real value (Radix would post its internal "empty" sentinel). */}
    {name && <input type="hidden" name={name} value={value} />}
    </>
  );
}

/* ───────────── calendar / date pickers ───────────── */

const pad = (n: number) => String(n).padStart(2, "0");
const toYmd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromYmd = (s: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : undefined;
};
const prettyDate = (d: Date) => d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

export function Calendar({ selected, onSelect, startYear, endYear, defaultMonth }: {
  selected?: Date; onSelect: (d: Date | undefined) => void; startYear?: number; endYear?: number; defaultMonth?: Date;
}) {
  const now = new Date();
  return (
    <DayPicker
      mode="single"
      selected={selected}
      onSelect={onSelect}
      defaultMonth={selected ?? defaultMonth}
      captionLayout="dropdown"
      startMonth={new Date(startYear ?? now.getFullYear() - 5, 0)}
      endMonth={new Date(endYear ?? now.getFullYear() + 3, 11)}
      showOutsideDays
      weekStartsOn={1}
      components={{
        Chevron: ({ orientation }) => (orientation === "left" ? <ChevronLeft size={16} /> : orientation === "right" ? <ChevronRight size={16} /> : <ChevronDown size={14} />),
      }}
      classNames={{
        root: "lg-cal p-3 text-cream",
        months: "relative",
        month: "space-y-2",
        month_caption: "flex h-9 items-center justify-center",
        caption_label: "flex items-center gap-1 font-display text-sm tracking-wider uppercase",
        dropdowns: "flex items-center gap-2 font-cond text-sm tracking-wider uppercase",
        dropdown_root: "relative inline-flex items-center gap-1 border border-white/15 px-2 py-1 hover:border-gold",
        dropdown: "absolute inset-0 cursor-pointer opacity-0",
        nav: "absolute inset-x-0 top-0 flex h-9 items-center justify-between",
        button_previous: "grid h-8 w-8 place-items-center text-gold hover:bg-white/10 disabled:opacity-30",
        button_next: "grid h-8 w-8 place-items-center text-gold hover:bg-white/10 disabled:opacity-30",
        month_grid: "w-full border-collapse",
        weekdays: "flex",
        weekday: "w-9 py-1 text-center font-cond text-[10px] tracking-[0.15em] text-cream/40 uppercase",
        week: "flex",
        day: "h-9 w-9 p-0 text-center text-sm",
        day_button: "h-9 w-9 cursor-pointer outline-none transition hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-gold",
        today: "font-bold text-gold",
        selected: "[&>button]:bg-crimson [&>button]:text-white [&>button]:hover:bg-crimson",
        outside: "text-cream/25",
        disabled: "opacity-30",
        hidden: "invisible",
      }}
    />
  );
}

function PickerShell({ open, setOpen, trigger, children }: { open: boolean; setOpen: (o: boolean) => void; trigger: ReactNode; children: ReactNode }) {
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={4} className="z-[200] border border-gold/30 bg-ink-2 shadow-[0_18px_40px_rgba(0,0,0,.55)] outline-none data-[state=open]:animate-[lgPop_.12s_ease-out]">
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** Date only. `value` is "yyyy-mm-dd" or "". */
export function DatePicker({ value, onChange, placeholder = "Pick a date", name, startYear, endYear, defaultMonth, disabled, uiSize = "md", className = "", id, ...aria }: {
  value: string; onChange: (v: string) => void; placeholder?: string; name?: string; startYear?: number; endYear?: number;
  defaultMonth?: Date; disabled?: boolean; uiSize?: ControlSize; className?: string; id?: string; "aria-label"?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = fromYmd(value);
  return (
    <>
      <PickerShell open={open} setOpen={setOpen} trigger={
        <button type="button" id={id} disabled={disabled} aria-label={aria["aria-label"]} className={cx(control, sizes[uiSize], "inline-flex items-center justify-between gap-2 text-left", !selected && "text-cream/40", className)}>
          <span className="truncate">{selected ? prettyDate(selected) : placeholder}</span>
          <CalendarDays size={15} className="shrink-0 text-gold" />
        </button>
      }>
        <Calendar selected={selected} onSelect={(d) => { onChange(d ? toYmd(d) : ""); setOpen(false); }} startYear={startYear} endYear={endYear} defaultMonth={defaultMonth} />
        {value && <div className="border-t border-white/10 p-2 text-right"><button type="button" onClick={() => { onChange(""); setOpen(false); }} className="font-cond text-xs tracking-wider text-cream/60 uppercase hover:text-cream">Clear</button></div>}
      </PickerShell>
      {name && <input type="hidden" name={name} value={value} />}
    </>
  );
}

const TIME_OPTIONS: Option[] = Array.from({ length: 24 * 12 }, (_, i) => {
  const h = Math.floor(i / 12), m = (i % 12) * 5;
  const v = `${pad(h)}:${pad(m)}`;
  const label = new Date(2000, 0, 1, h, m).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  return { value: v, label };
});

/** Date + time. `value` is local "yyyy-mm-ddTHH:mm" (like <input type="datetime-local">) or "". */
export function DateTimePicker({ value, onChange, placeholder = "Pick date and time", name, startYear, endYear, defaultTime = "19:00", className = "", id, ...aria }: {
  value: string; onChange: (v: string) => void; placeholder?: string; name?: string; startYear?: number; endYear?: number;
  defaultTime?: string; className?: string; id?: string; "aria-label"?: string;
}) {
  const [open, setOpen] = useState(false);
  const datePart = value.slice(0, 10);
  const timePart = value.length >= 16 ? value.slice(11, 16) : defaultTime;
  const selected = fromYmd(datePart);
  // Snap any odd minute (from older data) to the list so the Select can show it.
  const snapped = `${timePart.slice(0, 3)}${pad(Math.min(55, Math.round(Number(timePart.slice(3, 5)) / 5) * 5))}`;
  const label = selected ? `${prettyDate(selected)} · ${TIME_OPTIONS.find((t) => t.value === snapped)?.label ?? timePart}` : placeholder;
  return (
    <>
      <PickerShell open={open} setOpen={setOpen} trigger={
        <button type="button" id={id} aria-label={aria["aria-label"]} className={cx(control, sizes.md, "inline-flex items-center justify-between gap-2 text-left", !selected && "text-cream/40", className)}>
          <span className="truncate">{label}</span>
          <CalendarDays size={15} className="shrink-0 text-gold" />
        </button>
      }>
        <Calendar selected={selected} onSelect={(d) => d && onChange(`${toYmd(d)}T${snapped}`)} startYear={startYear} endYear={endYear} />
        <div className="flex items-center gap-2 border-t border-white/10 p-3">
          <Clock size={15} className="text-gold" />
          <Select uiSize="sm" aria-label="Kick-off time" value={snapped} onValueChange={(t) => onChange(`${datePart || toYmd(new Date())}T${t}`)} options={TIME_OPTIONS} className="!w-32" />
          <button type="button" onClick={() => setOpen(false)} className="ml-auto bg-crimson px-3 py-1.5 font-cond text-xs tracking-[0.15em] text-white uppercase hover:bg-[#e0213f]">Done</button>
        </div>
      </PickerShell>
      {name && <input type="hidden" name={name} value={value} />}
    </>
  );
}

/** Local "yyyy-mm-ddTHH:mm" ↔ ISO helpers for DateTimePicker values. */
export const isoToLocalInput = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : `${toYmd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const localInputToIso = (v: string) => (v ? new Date(v).toISOString() : null);

/* ───────────── checkbox / slider ───────────── */

export function Checkbox({ checked, onCheckedChange, label, description, disabled, id, ...aria }: {
  checked: boolean; onCheckedChange: (v: boolean) => void; label?: ReactNode; description?: ReactNode; disabled?: boolean; id?: string; "aria-label"?: string;
}) {
  const auto = useId();
  const cid = id ?? auto;
  return (
    <div className="flex items-start gap-2.5">
      <RCheckbox.Root
        id={cid}
        aria-label={aria["aria-label"]}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(v) => onCheckedChange(v === true)}
        className="mt-0.5 grid h-[18px] w-[18px] shrink-0 place-items-center border border-white/30 bg-ink transition outline-none hover:border-gold focus-visible:ring-2 focus-visible:ring-gold/40 disabled:opacity-40 data-[state=checked]:border-gold data-[state=checked]:bg-gold"
      >
        <RCheckbox.Indicator><Check size={13} strokeWidth={3} className="text-ink" /></RCheckbox.Indicator>
      </RCheckbox.Root>
      {(label || description) && (
        <label htmlFor={cid} className="cursor-pointer text-sm leading-snug select-none">
          {label}
          {description && <span className="block text-xs text-cream/50">{description}</span>}
        </label>
      )}
    </div>
  );
}

export function Slider({ label, value, min, max, step, onValueChange, format }: {
  label: string; value: number; min: number; max: number; step: number; onValueChange: (v: number) => void; format?: (v: number) => string;
}) {
  return (
    <div>
      <div className="flex justify-between font-cond text-[11px] tracking-[0.2em] text-muted uppercase"><span>{label}</span><span className="text-cream">{format ? format(value) : value}</span></div>
      <RSlider.Root value={[value]} min={min} max={max} step={step} onValueChange={([v]) => onValueChange(v)} className="relative mt-2 flex h-5 w-full touch-none items-center select-none" aria-label={label}>
        <RSlider.Track className="relative h-1 grow bg-white/15"><RSlider.Range className="absolute h-full bg-crimson" /></RSlider.Track>
        <RSlider.Thumb className="block h-4 w-4 border-2 border-gold bg-ink shadow outline-none hover:scale-110 focus-visible:ring-2 focus-visible:ring-gold/40" />
      </RSlider.Root>
    </div>
  );
}

/* ───────────── confirm / prompt dialogs ───────────── */

interface ConfirmOpts { title: string; message?: ReactNode; confirmLabel?: string; cancelLabel?: string; tone?: "danger" | "primary" }
interface PromptOpts extends ConfirmOpts { placeholder?: string; defaultValue?: string; inputType?: string; /** If set, the user must type exactly this to continue. */ requireText?: string; multiline?: boolean }
interface DialogApi {
  confirm: (o: ConfirmOpts) => Promise<boolean>;
  prompt: (o: PromptOpts) => Promise<string | null>;
}

const DialogCtx = createContext<DialogApi | null>(null);

/** Themed replacements for window.confirm / window.prompt. */
export function useDialog(): DialogApi {
  const ctx = useContext(DialogCtx);
  if (!ctx) throw new Error("useDialog must be used inside <DialogProvider>");
  return ctx;
}

type Pending = { kind: "confirm"; opts: ConfirmOpts; resolve: (v: boolean) => void } | { kind: "prompt"; opts: PromptOpts; resolve: (v: string | null) => void };

export function DialogProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [text, setText] = useState("");
  const settled = useRef(false);

  const confirm = useCallback((opts: ConfirmOpts) => new Promise<boolean>((resolve) => { settled.current = false; setPending({ kind: "confirm", opts, resolve }); }), []);
  const prompt = useCallback((opts: PromptOpts) => new Promise<string | null>((resolve) => { settled.current = false; setText(opts.defaultValue ?? ""); setPending({ kind: "prompt", opts, resolve }); }), []);
  const api = useMemo(() => ({ confirm, prompt }), [confirm, prompt]);

  const close = (ok: boolean) => {
    if (!pending || settled.current) return;
    settled.current = true;
    if (pending.kind === "confirm") pending.resolve(ok);
    else pending.resolve(ok ? text : null);
    setPending(null);
  };

  const o = pending?.opts;
  const needs = pending?.kind === "prompt" ? (pending.opts as PromptOpts).requireText : undefined;
  const blocked = !!needs && text !== needs;

  return (
    <DialogCtx.Provider value={api}>
      {children}
      <AlertDialog.Root open={!!pending} onOpenChange={(v) => { if (!v) close(false); }}>
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 z-[300] bg-ink/80 backdrop-blur-sm data-[state=open]:animate-[lgFade_.15s_ease-out]" />
          <AlertDialog.Content
            className="fixed top-1/2 left-1/2 z-[301] w-[min(92vw,460px)] -translate-x-1/2 -translate-y-1/2 border border-white/10 bg-ink-2 p-6 shadow-2xl outline-none data-[state=open]:animate-[lgPop_.15s_ease-out]"
            onKeyDown={(e) => { if (e.key === "Enter" && pending?.kind === "prompt" && !(o as PromptOpts).multiline && !blocked) { e.preventDefault(); close(true); } }}
          >
            <span className={cx("absolute inset-x-0 top-0 h-1", o?.tone === "danger" ? "bg-crimson" : "bg-gradient-to-r from-crimson via-gold to-crimson")} />
            <AlertDialog.Title className="font-display text-xl tracking-wide uppercase">{o?.title}</AlertDialog.Title>
            {o?.message ? <AlertDialog.Description asChild><div className="mt-2 text-sm leading-relaxed whitespace-pre-line text-cream/70">{o.message}</div></AlertDialog.Description> : <AlertDialog.Description className="sr-only">{o?.title}</AlertDialog.Description>}
            {pending?.kind === "prompt" && (
              <div className="mt-4">
                {(o as PromptOpts).multiline
                  ? <Textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={(o as PromptOpts).placeholder} />
                  : <Input autoFocus type={(o as PromptOpts).inputType ?? "text"} value={text} onChange={(e) => setText(e.target.value)} placeholder={(o as PromptOpts).placeholder ?? (needs ? `Type ${needs}` : undefined)} />}
              </div>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <AlertDialog.Cancel asChild>
                <button type="button" className="border border-white/20 px-4 py-2 font-cond text-xs tracking-[0.15em] uppercase hover:border-white/50">{o?.cancelLabel ?? "Cancel"}</button>
              </AlertDialog.Cancel>
              <button
                type="button"
                disabled={blocked}
                onClick={() => close(true)}
                className={cx("px-4 py-2 font-cond text-xs tracking-[0.15em] uppercase transition disabled:cursor-not-allowed disabled:opacity-40", o?.tone === "danger" ? "bg-crimson text-white hover:bg-[#e0213f]" : "bg-gold text-ink hover:bg-[#f3c868]")}
              >
                {o?.confirmLabel ?? "Confirm"}
              </button>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </DialogCtx.Provider>
  );
}
