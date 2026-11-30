import { PageSkeleton, Skel } from "@/Components/ui/Loaders";

export default function Loading() {
  return (
    <PageSkeleton label="news">
      <div className="grid gap-5 md:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="border border-white/10 bg-ink-2">
            <Skel className="aspect-video w-full" />
            <div className="space-y-2 p-4"><Skel className="h-3 w-24" /><Skel className="h-5 w-4/5" /><Skel className="h-3 w-full" /></div>
          </div>
        ))}
      </div>
    </PageSkeleton>
  );
}
