import { FixtureSkeleton, PageSkeleton, Skel } from "@/Components/ui/Loaders";

export default function Loading() {
  return (
    <PageSkeleton label="fixtures">
      <div className="flex gap-2"><Skel className="h-9 w-32" /><Skel className="h-9 w-32" /><Skel className="h-9 w-32" /></div>
      <div className="mt-8"><FixtureSkeleton rows={8} /></div>
    </PageSkeleton>
  );
}
