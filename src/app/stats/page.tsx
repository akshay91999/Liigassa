import type { Metadata } from "next";
import { cld } from "@/lib/img";
import TornTitle from "@/Components/ui/TornTitle";
import Link from "next/link";
import { getFullStats, getLeaders, getSeasonAndTeams } from "@/lib/public/data";
import { PageActions, StatsPdfButton } from "@/Components/league/PdfButtons";
import { themeFor } from "@/lib/positions";

export const metadata: Metadata = { title: "Stats", description: "Golden boot, playmaker, golden glove and more from Red Star Liigassa.", alternates: { canonical: "/stats" } };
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
  let full: Awaited<ReturnType<typeof getFullStats>> | null = null;
  let teams: Record<string, string> = {};
  let teamList: { _id: string; name: string }[] = [];
  let seasonName = "Season 3";
  try {
    const st = await getSeasonAndTeams();
    teams = Object.fromEntries(st.teams.map((t) => [t._id, t.name]));
    teamList = st.teams.map((t) => ({ _id: t._id, name: t.name }));
    seasonName = st.season.name;
    [data, full] = await Promise.all([getLeaders(st.season.id), getFullStats(st.season.id)]);
  } catch (e) {
    console.error("stats unavailable", (e as Error).message);
  }

  return (
    <section className="min-h-screen px-4 pt-28 pb-20 md:px-6">
      <div className="mx-auto max-w-7xl">
        <TornTitle eyebrow="Leaderboards" title="Stats" accent="Who's running the league" />
        {full && full.players.length > 0 && (
          <PageActions>
            <StatsPdfButton players={full.players} teamStats={full.teams} playerInfo={full.playerInfo} teams={teamList} seasonName={seasonName} />
          </PageActions>
        )}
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
                    <img src={cld(top.image, 360)} alt="" loading="lazy" className="absolute right-2 bottom-0 h-[150px] w-auto object-contain" />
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

        {full && full.players.length > 0 && (
          <div className="mt-14">
            <h2 className="mb-4 font-display text-2xl tracking-wide uppercase">Every player</h2>
            <div className="overflow-x-auto border border-white/10">
              <table className="w-full min-w-[760px] text-sm">
                <thead className="bg-ink-2 font-cond text-[11px] tracking-[0.2em] text-muted uppercase">
                  <tr>
                    <th className="p-3 text-left">Player</th><th className="p-3 text-left">Team</th>
                    <th className="p-3">Goals</th><th className="p-3">Assists</th><th className="p-3">Pens</th><th className="p-3">OG</th>
                    <th className="p-3">Yellow</th><th className="p-3">Red</th><th className="p-3">Clean sheets</th><th className="p-3">MOTM</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {full.players.map((p) => {
                    const info = full!.playerInfo[p.playerId];
                    return (
                      <tr key={p.playerId}>
                        <td className="p-3">
                          <Link href={`/players/${p.playerId}`} className="flex items-center gap-2 hover:text-gold">
                            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: themeFor(info?.position ?? "").accent }} />
                            {info?.fullname ?? "Unknown"}
                          </Link>
                        </td>
                        <td className="p-3 text-cream/60">{info?.teamId ? teams[info.teamId] : ""}</td>
                        <td className="p-3 text-center font-display text-gold">{p.goals}</td>
                        <td className="p-3 text-center">{p.assists}</td>
                        <td className="p-3 text-center">{p.penalties}</td>
                        <td className="p-3 text-center">{p.ownGoals}</td>
                        <td className="p-3 text-center">{p.yellows}</td>
                        <td className="p-3 text-center">{p.reds}</td>
                        <td className="p-3 text-center">{p.cleanSheets}</td>
                        <td className="p-3 text-center">{p.motm}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <h2 className="mt-12 mb-4 font-display text-2xl tracking-wide uppercase">Teams</h2>
            <div className="overflow-x-auto border border-white/10">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="bg-ink-2 font-cond text-[11px] tracking-[0.2em] text-muted uppercase">
                  <tr><th className="p-3 text-left">Team</th><th className="p-3">P</th><th className="p-3">W</th><th className="p-3">D</th><th className="p-3">L</th><th className="p-3">GF</th><th className="p-3">GA</th><th className="p-3">Clean sheets</th><th className="p-3">Yellow</th><th className="p-3">Red</th></tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {[...full.teams].sort((a, b) => b.gf - a.gf).map((t) => (
                    <tr key={t.teamId}>
                      <td className="p-3">{teams[t.teamId] ?? "?"}</td>
                      {[t.played, t.won, t.drawn, t.lost, t.gf, t.ga, t.cleanSheets, t.yellows, t.reds].map((v, i) => <td key={i} className="p-3 text-center">{v}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
