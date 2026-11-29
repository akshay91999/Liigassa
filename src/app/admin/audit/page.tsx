import { connectDB } from "@/lib/mongodb";
import { AdminAction } from "@/models/League";
import { AdminHeader } from "@/Components/admin/AdminShell";

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const size = 50;
  await connectDB();
  const [rows, total] = await Promise.all([
    AdminAction.find().sort({ createdAt: -1 }).skip((page - 1) * size).limit(size).lean(),
    AdminAction.countDocuments(),
  ]);
  const pages = Math.max(1, Math.ceil(total / size));

  return (
    <div>
      <AdminHeader title="Audit log" subtitle={`${total} recorded admin and auction actions`} />
      <div className="overflow-x-auto border border-white/10">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-ink-2 font-cond text-[11px] tracking-[0.2em] text-muted uppercase">
            <tr><th className="p-3 text-left">When</th><th className="p-3 text-left">Who</th><th className="p-3 text-left">Action</th><th className="p-3 text-left">Target</th><th className="p-3 text-left">Details</th></tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {rows.map((r) => (
              <tr key={String(r._id)}>
                <td className="p-3 whitespace-nowrap text-cream/60">{new Date(r.createdAt).toLocaleString("en-IN")}</td>
                <td className="p-3">{r.actorName}</td>
                <td className="p-3 font-cond tracking-wider uppercase">{r.action.replace(/_/g, " ")}</td>
                <td className="p-3">{r.target}</td>
                <td className="p-3 font-mono text-xs text-cream/50">{r.payload ? JSON.stringify(r.payload) : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex gap-3 font-cond text-sm tracking-wider uppercase">
        {page > 1 && <a href={`?page=${page - 1}`} className="text-gold">← Newer</a>}
        <span className="text-cream/50">Page {page} of {pages}</span>
        {page < pages && <a href={`?page=${page + 1}`} className="text-gold">Older →</a>}
      </div>
    </div>
  );
}
