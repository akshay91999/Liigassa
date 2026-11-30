import { PageSkeleton, TileGridSkeleton } from "@/Components/ui/Loaders";

export default function Loading() {
  return (
    <PageSkeleton label="gallery">
      <TileGridSkeleton count={12} className="grid-cols-2 md:grid-cols-3 xl:grid-cols-4" />
    </PageSkeleton>
  );
}
