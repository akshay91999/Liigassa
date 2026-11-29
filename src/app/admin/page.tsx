import Link from "next/link";
import { connectDB } from "@/lib/mongodb";
import Player from "@/models/Player";
import { AdminAction, Team, currentSeason } from "@/models/League";
import { AdminHeader } from "@/Components/admin/AdminShell";
import { POSITION_THEMES } from "@/lib/positions";

export default async function AdminDashboard() {
  await connectDB();
  const season = await currentSeason();
  const [byStatus, byPosition, teams, recent] = await Promise.all([
    Player.aggregate<{ _id: string; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
    Player.aggregate<{ _id: string; n: number }>([
      { $match: { status: { $ne: "rejected" } } },
      { $group: { _id: "$position", n: { $sum: 1 } } },
    ]),
    Team.find({ seasonId: season._id }).sort({ name: 1 }).lean(),
    AdminAction.find().sort({ createdAt: -1 }).limit(8).lean(),
  ]);
  const count = (s: string) => byStatus.find((x) => x._id === s)?.n ?? 0;
  const total = byStatus.reduce((a, b) => a + b.n, 0);

  const tiles = [
    { label: "Registrations", value: total, href: "/admin/players", color: "#fff6dc" },
    { label: "Pending approval", value: count("pending"), href: "/admin/players?status=pending", color: "#e9b949" },
    { label: "Approved / in pool", value: count("approved") + count("in_pool"), href: "/admin/players?status=approved", color: "#2fd18a" },
    { label: "Sold", value: count("sold"), href: "/admin/auction", color: "#c8102e" },
  ];

  return (
    <div>
      <AdminHeader title="Dashboard" subtitle={`${season.name} · ${season.status}`} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <Link key={t.label} href={t.href} className="relative border border-white/10 bg-ink-2 p-4 transition hover:border-white/30">
            <span className="absolute inset-x-0 top-0 h-[3px]" style={{ background: t.color }} />
            <p className="font-cond text-[11px] tracking-[0.25em] text-muted uppercase">{t.label}</p>
            <p className="mt-1 font-display text-4xl">{t.value}</p>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="border border-white/10 bg-ink-2 p-5">
          <h2 className="font-cond text-sm tracking-[0.25em] text-gold uppercase">Pool by position</h2>
          <div className="mt-4 space-y-3">
            {Object.values(POSITION_THEMES).map((t) => {
              const n = byPosition.find((x) => x._id === t.label)?.n ?? 0;
              const pct = total ? Math.round((n / total) * 100) : 0;
              return (
                <div key={t.code}>
                  <div className="flex justify-between font-cond text-sm tracking-wider uppercase">
                    <span>{t.label}</span>
                    <span style={{ color: t.accent }}>{n}</span>
                  </div>
                  <div className="mt-1 h-2 bg-white/5">
                    <div className="h-full" style={{ width: `${pct}%`, background: t.accent }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="border border-white/10 bg-ink-2 p-5">
          <h2 className="font-cond text-sm tracking-[0.25em] text-gold uppercase">Teams and purses</h2>
          <div className="mt-4 divide-y divide-white/5">
            {teams.length === 0 && <p className="text-sm text-cream/60">No teams yet. Run <code>npm run seed</code> or add them under Teams.</p>}
            {teams.map((t) => (
              <div key={String(t._id)} className="flex items-center justify-between py-2 text-sm">
                <span>{t.name}</span>
                <span className="font-display text-gold">₹{t.purseRemaining.toLocaleString("en-IN")}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="mt-6 border border-white/10 bg-ink-2 p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-cond text-sm tracking-[0.25em] text-gold uppercase">Recent admin activity</h2>
          <Link href="/admin/audit" className="font-cond text-xs tracking-wider text-cream/60 uppercase hover:text-cream">View all</Link>
        </div>
        <ul className="mt-3 divide-y divide-white/5 text-sm">
          {recent.length === 0 && <li className="py-2 text-cream/60">Nothing yet.</li>}
          {recent.map((a) => (
            <li key={String(a._id)} className="flex justify-between gap-4 py-2">
              <span><span className="text-cream">{a.actorName}</span> <span className="text-cream/60">{a.action.replace(/_/g, " ")}</span> {a.target}</span>
              <span className="shrink-0 text-cream/40">{new Date(a.createdAt).toLocaleString("en-IN")}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
