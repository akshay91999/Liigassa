"use client";

/** The visible confirm/prompt dialog (Radix AlertDialog). Loaded the first time a dialog opens. */
import { AlertDialog } from "radix-ui";
import { Input, Textarea, cx } from "./controls";
import type { Pending, PromptOpts } from "./dialogTypes";

export default function DialogModal({ pending, text, setText, close }: {
  pending: Pending | null; text: string; setText: (v: string) => void; close: (ok: boolean) => void;
}) {
  const o = pending?.opts;
  const needs = pending?.kind === "prompt" ? (pending.opts as PromptOpts).requireText : undefined;
  const blocked = !!needs && text !== needs;
  return (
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
  );
}
