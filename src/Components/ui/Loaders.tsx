/**
 * Loading skeletons shaped like the real pages, so content swaps in without the layout jumping.
 * Server-safe (no hooks, no motion library): used by every route's loading.tsx and by admin pages.
 */

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/** One shimmering block. */
export function Skel({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return <div aria-hidden className={cx("skel", className)} style={style} />;
}

/** Screen-reader announcement shared by every loader. */
function Status({ label }: { label: string }) {
  return <span className="sr-only" role="status" aria-live="polite">{label}…</span>;
}

/** The torn-paper page title, as a placeholder. */
export function TitleSkeleton({ accent = true }: { accent?: boolean }) {
  return (
    <div>
      <Skel className="h-3 w-40" />
      <Skel className="mt-4 h-14 w-72 max-w-full md:h-16 md:w-96" />
      {accent && <Skel className="mt-3 h-8 w-56 max-w-full !bg-crimson/25" />}
    </div>
  );
}

/** Auction-card shaped placeholder (16:9 poster). */
export function CardSkeleton({ className = "" }: { className?: string }) {
  return (
    <div className={cx("relative aspect-video overflow-hidden border border-white/10 bg-ink-2", className)} aria-hidden>
      <div className="absolute inset-y-0 left-0 w-[58%] bg-white/[0.03]" />
      <div className="absolute top-[22%] left-[6%] w-[46%] space-y-3">
        <Skel className="h-[18%] min-h-6 w-full !bg-cream/10" />
        <Skel className="h-[14%] min-h-5 w-4/5 !bg-cream/10" />
        <div className="flex gap-2 pt-2"><Skel className="h-10 w-12" /><Skel className="h-10 w-16" /><Skel className="h-10 w-16" /></div>
      </div>
      <Skel className="absolute right-[6%] bottom-0 h-[78%] w-[30%] rounded-t-full !bg-white/[0.06]" />
    </div>
  );
}

export function CardGridSkeleton({ count = 6, className = "md:grid-cols-2 xl:grid-cols-3" }: { count?: number; className?: string }) {
  return (
    <div className={cx("grid gap-5", className)}>
      {Array.from({ length: count }, (_, i) => <CardSkeleton key={i} />)}
    </div>
  );
}

export function TableSkeleton({ rows = 8, cols = 6, className = "" }: { rows?: number; cols?: number; className?: string }) {
  return (
    <div className={cx("overflow-hidden border border-white/10", className)} aria-hidden>
      <div className="flex gap-4 bg-ink-3 px-4 py-3">
        {Array.from({ length: cols }, (_, c) => <Skel key={c} className={cx("h-3", c === 0 ? "w-40" : "w-12")} />)}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex items-center gap-4 border-t border-white/5 px-4 py-3.5">
          <Skel className="h-7 w-7 shrink-0 rounded-full" />
          <Skel className="h-3.5 w-36" style={{ width: `${8 + ((r * 37) % 6)}rem` }} />
          <div className="ml-auto flex gap-4">
            {Array.from({ length: Math.max(cols - 2, 1) }, (_, c) => <Skel key={c} className="h-3.5 w-8" />)}
          </div>
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton({ rows = 5, className = "" }: { rows?: number; className?: string }) {
  return (
    <div className={cx("space-y-3", className)} aria-hidden>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex items-center gap-4 border border-white/10 bg-ink-2 p-4">
          <Skel className="h-10 w-10 shrink-0" />
          <div className="flex-1 space-y-2"><Skel className="h-4 w-1/3" /><Skel className="h-3 w-1/2" /></div>
          <Skel className="h-8 w-20" />
        </div>
      ))}
    </div>
  );
}

/** Fixture rows: crest – score – crest. */
export function FixtureSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="grid gap-3 md:grid-cols-2" aria-hidden>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="border border-white/10 bg-ink-2 p-4">
          <Skel className="h-3 w-32" />
          <div className="mt-4 flex items-center gap-3">
            <Skel className="h-10 w-10 rounded-full" /><Skel className="h-4 flex-1" />
            <Skel className="h-8 w-16 !bg-gold/15" />
            <Skel className="h-4 flex-1" /><Skel className="h-10 w-10 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function TileGridSkeleton({ count = 8, className = "grid-cols-2 md:grid-cols-4", tile = "aspect-[4/3]" }: { count?: number; className?: string; tile?: string }) {
  return (
    <div className={cx("grid gap-3", className)} aria-hidden>
      {Array.from({ length: count }, (_, i) => <Skel key={i} className={tile} />)}
    </div>
  );
}

/** Standard public page frame: same paddings as the real pages, title, then the body skeleton. */
export function PageSkeleton({ label, children, title = true }: { label: string; children: React.ReactNode; title?: boolean }) {
  return (
    <section className="min-h-screen px-4 pt-28 pb-20 md:px-6">
      <Status label={`Loading ${label}`} />
      <div className="mx-auto max-w-7xl">
        {title && <TitleSkeleton />}
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

/** Admin pages: a header row then the body. */
export function AdminSkeleton({ variant = "list" }: { variant?: "list" | "table" | "cards" | "form" }) {
  return (
    <div className="mt-2">
      <Status label="Loading" />
      {variant === "table" && <TableSkeleton rows={8} />}
      {variant === "list" && <ListSkeleton rows={5} />}
      {variant === "cards" && <TileGridSkeleton count={6} className="sm:grid-cols-2 xl:grid-cols-3" tile="h-44" />}
      {variant === "form" && (
        <div className="grid gap-4 border border-white/10 bg-ink-2 p-5 md:grid-cols-3" aria-hidden>
          {Array.from({ length: 6 }, (_, i) => <div key={i} className="space-y-2"><Skel className="h-3 w-24" /><Skel className="h-10 w-full" /></div>)}
        </div>
      )}
    </div>
  );
}

/** Small crest + spinning ring, for full-screen waits (auction rooms) when a skeleton doesn't fit. */
export function CrestSpinner({ label = "Loading" }: { label?: string }) {
  return (
    <div className="grid min-h-[60vh] place-items-center" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-4">
        <div className="relative h-20 w-20">
          <span className="absolute inset-0 animate-spin rounded-full border-2 border-white/10 border-t-gold motion-reduce:animate-none" />
          {/* eslint-disable-next-line @next/next/no-img-element -- tiny static logo, no optimisation needed */}
          <img src="/Ligassalogopng.png" alt="" className="absolute inset-3 h-14 w-14 object-contain" />
        </div>
        <span className="font-cond text-xs tracking-[0.3em] text-cream/60 uppercase">{label}</span>
      </div>
    </div>
  );
}
