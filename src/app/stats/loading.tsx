import { ListSkeleton, PageSkeleton, Skel } from "@/Components/ui/Loaders";

export default function Loading() {
  return (
    <PageSkeleton label="stats">
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i}><Skel className="mb-3 h-4 w-32 !bg-gold/20" /><ListSkeleton rows={4} /></div>
        ))}
      </div>
    </PageSkeleton>
  );
}
