import { CardSkeleton, PageSkeleton } from "@/Components/ui/Loaders";

export default function Loading() {
  return (
    <PageSkeleton label="your card">
      <CardSkeleton className="max-w-3xl" />
    </PageSkeleton>
  );
}
