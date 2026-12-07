"use client";

/**
 * Themed replacements for window.confirm / window.prompt. The provider is tiny and sits in the
 * root layout; the dialog itself (Radix) only downloads the first time a dialog is opened.
 */
import dynamic from "next/dynamic";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import type { ConfirmOpts, DialogApi, Pending, PromptOpts } from "./dialogTypes";

const DialogModal = dynamic(() => import("./DialogModal"), { ssr: false });

const DialogCtx = createContext<DialogApi | null>(null);

export function useDialog(): DialogApi {
  const ctx = useContext(DialogCtx);
  if (!ctx) throw new Error("useDialog must be used inside <DialogProvider>");
  return ctx;
}

export function DialogProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [used, setUsed] = useState(false);
  const [text, setText] = useState("");
  const settled = useRef(false);

  const confirm = useCallback((opts: ConfirmOpts) => new Promise<boolean>((resolve) => { settled.current = false; setUsed(true); setPending({ kind: "confirm", opts, resolve }); }), []);
  const prompt = useCallback((opts: PromptOpts) => new Promise<string | null>((resolve) => { settled.current = false; setUsed(true); setText(opts.defaultValue ?? ""); setPending({ kind: "prompt", opts, resolve }); }), []);
  const api = useMemo(() => ({ confirm, prompt }), [confirm, prompt]);

  const close = (ok: boolean) => {
    if (!pending || settled.current) return;
    settled.current = true;
    if (pending.kind === "confirm") pending.resolve(ok);
    else pending.resolve(ok ? text : null);
    setPending(null);
  };

  return (
    <DialogCtx.Provider value={api}>
      {children}
      {used && <DialogModal pending={pending} text={text} setText={setText} close={close} />}
    </DialogCtx.Provider>
  );
}
