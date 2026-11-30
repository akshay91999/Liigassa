"use client";

import { useState, type ReactNode } from "react";
import { FileDown, Loader2 } from "lucide-react";
import { useToast } from "@/Components/ui/Toast";
import { downloadFixturesPdf, downloadStandingsPdf, downloadStatsPdf } from "@/lib/reports";

function PdfButton({ label, make }: { label: string; make: () => Promise<unknown> | unknown }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try { await make(); } catch { toast("Couldn't create the PDF. Try again.", "error"); } finally { setBusy(false); }
      }}
      className="inline-flex items-center gap-2 border border-white/15 bg-ink-2 px-4 py-2 font-cond text-xs tracking-[0.2em] uppercase transition hover:border-gold disabled:opacity-50"
    >
      {busy ? <Loader2 size={14} className="animate-spin" /> : <FileDown size={14} />}
      {label}
    </button>
  );
}

type FixturesArgs = Parameters<typeof downloadFixturesPdf>[0];
type StandingsArgs = Parameters<typeof downloadStandingsPdf>[0];
type StatsArgs = Parameters<typeof downloadStatsPdf>[0];

export const FixturesPdfButton = (p: FixturesArgs) => <PdfButton label="Download PDF" make={() => downloadFixturesPdf(p)} />;
export const StandingsPdfButton = (p: StandingsArgs) => <PdfButton label="Download PDF" make={() => downloadStandingsPdf(p)} />;
export const StatsPdfButton = (p: StatsArgs) => <PdfButton label="Download stats PDF" make={() => downloadStatsPdf(p)} />;

export function PageActions({ children }: { children: ReactNode }) {
  return <div className="mt-6 flex flex-wrap gap-2">{children}</div>;
}
