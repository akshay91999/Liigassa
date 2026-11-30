import { CardGridSkeleton, PageSkeleton, Skel } from "@/Components/ui/Loaders";

export default function Loading() {
  return (
    <PageSkeleton label="players">
      <div className="flex flex-wrap gap-2">{Array.from({ length: 5 }, (_, i) => <Skel key={i} className="h-9 w-28" />)}</div>
      <div className="mt-4 flex flex-wrap gap-2"><Skel className="h-10 w-72 max-w-full" /><Skel className="h-10 w-40" /><Skel className="h-10 w-44" /><Skel className="h-10 w-40" /></div>
      <CardGridSkeleton count={6} className="mt-8 md:grid-cols-2 xl:grid-cols-3" />
    </PageSkeleton>
  );
}
