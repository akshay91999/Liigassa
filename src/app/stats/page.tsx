import type { Metadata } from "next";
import TornTitle from "@/Components/ui/TornTitle";
import { getLeaders, getSeasonAndTeams } from "@/lib/public/data";
import { themeFor } from "@/lib/positions";

export const metadata: Metadata = { title: "Stats", description: "Golden boot, playmaker, golden glove and more from Red Star Liigassa." };
export const revalidate = 60;

const BOARDS = [
  { key: "goals", title: "Golden boot", unit: "goals", color: "#e9b949" },
  { key: "assists", title: "Playmaker", unit: "assists", color: "#3d8bff" },
  { key: "cleanSheets", title: "Golden glove", unit: "clean sheets", color: "#2fd18a" },
  { key: "motm", title: "Player of the match", unit: "awards", color: "#c8102e" },
  { key: "yellows", title: "Yellow cards", unit: "yellows", color: "#f3c25a" },
  { key: "reds", title: "Red cards", unit: "reds", color: "#e8354f" },
] as const;

export default async function StatsPage() {
  let data: Awaited<ReturnType<typeof getLeaders>> | null = null;
  let teams: Record<string, string> = {};
  try {
    const st = await getSeasonAndTeams();
    teams = Object.fromEntries(st.teams.map((t) => [t._id, t.name]));
    data = await getLeaders(st.season.id);
  } catch (e) {
    console.error("stats unavailable", (e as Error).message);
  }

  return (
    <section className="min-h-screen px-4 pt-28 pb-20 md:px-6">
      <div className="mx-auto max-w-7xl">
        <TornTitle eyebrow="Leaderboards" title="Stats" accent="Who's running the league" />
        <div className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {BOARDS.map((b) => {
            const rows = data?.boards[b.key] ?? [];
            const top = rows[0] && data?.players[rows[0].id];
            return (
              <div key={b.key} className="relative overflow-hidden border border-white/10 bg-ink-2">
                <span className="absolute inset-x-0 top-0 h-1" style={{ background: b.color }} />
                <div className="relative flex h-40 items-end overflow-hidden p-4" style={{ background: `radial-gradient(80% 100% at 80% 100%, ${b.color}44, transparent)` }}>
                  {top && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={top.image} alt="" className="absolute right-2 bottom-0 h-[150px] w-auto object-contain" />
                  )}
                  <div className="relative">
                    <p className="font-cond text-[11px] tracking-[0.3em] uppercase" style={{ color: b.color }}>★ {b.title}</p>
                    {top ? (
                      <>
                        <p className="mt-1 max-w-[60%] font-display text-2xl leading-tight uppercase">{top.fullname}</p>
                        <p className="font-display text-4xl" style={{ color: b.color }}>{rows[0].value} <span className="font-cond text-xs tracking-wider text-cream/60 uppercase">{b.unit}</span></p>
                      </>
                    ) : (
                      <p className="mt-1 text-sm text-cream/50">Nobody yet</p>
                    )}
                  </div>
                </div>
                <ol className="divide-y divide-white/5 px-4 pb-3">
                  {rows.slice(1, 8).map((r, i) => {
                    const p = data!.players[r.id];
                    if (!p) return null;
                    return (
                      <li key={r.id} className="flex items-center gap-3 py-2 text-sm">
                        <span className="w-5 font-display text-cream/50">{i + 2}</span>
                        <span className="h-2 w-2 rounded-full" style={{ background: themeFor(p.position).accent }} />
                        <span className="flex-1 truncate">{p.fullname}<span className="ml-2 text-xs text-cream/40">{p.teamId ? teams[p.teamId] : ""}</span></span>
                        <span className="font-display" style={{ color: b.color }}>{r.value}</span>
                      </li>
                    );
                  })}
                </ol>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
