import { CardGridSkeleton, PageSkeleton, TileGridSkeleton } from "@/Components/ui/Loaders";

export default function Loading() {
  return (
    <PageSkeleton label="team">
      <TileGridSkeleton count={4} tile="h-24" />
      <CardGridSkeleton count={6} className="mt-10 md:grid-cols-2 xl:grid-cols-3" />
    </PageSkeleton>
  );
}
