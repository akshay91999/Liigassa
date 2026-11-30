import { PageSkeleton, TableSkeleton } from "@/Components/ui/Loaders";

export default function Loading() {
  return (
    <PageSkeleton label="standings">
      <TableSkeleton rows={8} cols={9} />
    </PageSkeleton>
  );
}
