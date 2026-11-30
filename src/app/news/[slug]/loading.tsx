import { PageSkeleton, Skel } from "@/Components/ui/Loaders";

export default function Loading() {
  return (
    <PageSkeleton label="article" title={false}>
      <div className="mx-auto max-w-3xl">
        <Skel className="h-3 w-32" />
        <Skel className="mt-4 h-12 w-full" />
        <Skel className="mt-6 aspect-video w-full" />
        <div className="mt-8 space-y-3">{Array.from({ length: 8 }, (_, i) => <Skel key={i} className="h-4" style={{ width: `${70 + ((i * 13) % 30)}%` }} />)}</div>
      </div>
    </PageSkeleton>
  );
}
