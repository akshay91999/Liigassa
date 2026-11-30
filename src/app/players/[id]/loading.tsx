import { CardSkeleton, PageSkeleton, TileGridSkeleton } from "@/Components/ui/Loaders";

export default function Loading() {
  return (
    <PageSkeleton label="player" title={false}>
      <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <CardSkeleton />
        <TileGridSkeleton count={6} className="grid-cols-2 content-start" tile="h-24" />
      </div>
    </PageSkeleton>
  );
}
