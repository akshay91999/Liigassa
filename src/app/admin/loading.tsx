import { AdminSkeleton, Skel } from "@/Components/ui/Loaders";

export default function Loading() {
  return (
    <div>
      <div className="mb-6"><Skel className="h-8 w-48" /><Skel className="mt-2 h-3 w-72 max-w-full" /></div>
      <AdminSkeleton variant="list" />
    </div>
  );
}
