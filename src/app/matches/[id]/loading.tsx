import { ListSkeleton, PageSkeleton, Skel } from "@/Components/ui/Loaders";

export default function Loading() {
  return (
    <PageSkeleton label="match" title={false}>
      <div className="flex items-center justify-center gap-6 border border-white/10 bg-ink-2 p-8">
        <Skel className="h-20 w-20 rounded-full" /><Skel className="h-16 w-32 !bg-gold/15" /><Skel className="h-20 w-20 rounded-full" />
      </div>
      <ListSkeleton rows={5} className="mt-8" />
    </PageSkeleton>
  );
}
