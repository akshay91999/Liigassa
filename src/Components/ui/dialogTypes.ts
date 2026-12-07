import type { ReactNode } from "react";

export interface ConfirmOpts { title: string; message?: ReactNode; confirmLabel?: string; cancelLabel?: string; tone?: "danger" | "primary" }
export interface PromptOpts extends ConfirmOpts { placeholder?: string; defaultValue?: string; inputType?: string; /** If set, the user must type exactly this to continue. */ requireText?: string; multiline?: boolean }
export interface DialogApi {
  confirm: (o: ConfirmOpts) => Promise<boolean>;
  prompt: (o: PromptOpts) => Promise<string | null>;
}

export type Pending = { kind: "confirm"; opts: ConfirmOpts; resolve: (v: boolean) => void } | { kind: "prompt"; opts: PromptOpts; resolve: (v: string | null) => void };
