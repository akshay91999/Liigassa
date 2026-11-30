import { CardGridSkeleton, Skel, TileGridSkeleton } from "@/Components/ui/Loaders";

export default function Loading() {
  return (
    <div>
      <span className="sr-only" role="status">Loading…</span>
      <section className="relative flex min-h-[88vh] items-end overflow-hidden bg-ink-2 px-4 pt-28 pb-16 md:px-6">
        <div className="mx-auto w-full max-w-7xl">
          <Skel className="h-3 w-72 max-w-full" />
          <Skel className="mt-6 h-20 w-[34rem] max-w-full md:h-28" />
          <Skel className="mt-4 h-10 w-80 max-w-full !bg-crimson/25" />
          <div className="mt-8 flex gap-3"><Skel className="h-12 w-40 !bg-gold/20" /><Skel className="h-12 w-40" /></div>
        </div>
      </section>
      <Skel className="h-11 w-full !bg-crimson/20" />
      <section className="mx-auto max-w-7xl space-y-12 px-4 py-16 md:px-6">
        <TileGridSkeleton count={4} tile="h-28" />
        <CardGridSkeleton count={3} />
      </section>
    </div>
  );
}
