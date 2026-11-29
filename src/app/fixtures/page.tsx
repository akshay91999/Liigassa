import type { Metadata } from "next";
import MatchCard from "@/Components/league/MatchCard";
import TornTitle from "@/Components/ui/TornTitle";
import { getMatches, getSeasonAndTeams, type PublicMatch } from "@/lib/public/data";

export const metadata: Metadata = { title: "Fixtures and results", description: "Every Red Star Liigassa match: kick-off times, live scores and results." };
export const revalidate = 30;

export default async function FixturesPage() {
  let matches: PublicMatch[] = [];
  let teams: Awaited<ReturnType<typeof getSeasonAndTeams>>["teams"] = [];
  let seasonName = "Season 3";
  try {
    const st = await getSeasonAndTeams();
    teams = st.teams;
    seasonName = st.season.name;
    matches = await getMatches(st.season.id);
  } catch (e) {
    console.error("fixtures unavailable", (e as Error).message);
  }
  const byTeam = Object.fromEntries(teams.map((t) => [t._id, t]));
  const groups = new Map<string, PublicMatch[]>();
  for (const m of matches) {
    const key = m.stage === "league" ? `Matchday ${m.matchday}` : m.stage === "final" ? "Final" : m.stage === "semi" ? "Semi-finals" : "Other matches";
    groups.set(key, [...(groups.get(key) ?? []), m]);
  }
  const live = matches.filter((m) => m.status === "live" || m.status === "ht");

  return (
    <section className="min-h-screen px-4 pt-28 pb-20 md:px-6">
      <div className="mx-auto max-w-5xl">
        <TornTitle eyebrow={seasonName} title="Fixtures" accent="Results and kick-offs" />
        {live.length > 0 && (
          <div className="mt-10">
            <p className="mb-3 font-cond text-xs tracking-[0.3em] text-crimson uppercase">● Live now</p>
            <div className="grid gap-3 md:grid-cols-2">{live.map((m) => <MatchCard key={m._id} match={m} teams={byTeam} />)}</div>
          </div>
        )}
        {[...groups.entries()].map(([label, ms]) => (
          <div key={label} className="mt-10">
            <p className="mb-3 flex items-center gap-3 font-cond text-sm tracking-[0.3em] text-gold uppercase"><span className="h-[2px] w-8 bg-gold" />{label}</p>
            <div className="grid gap-3 md:grid-cols-2">{ms.map((m) => <MatchCard key={m._id} match={m} teams={byTeam} />)}</div>
          </div>
        ))}
        {matches.length === 0 && <p className="mt-12 border border-dashed border-white/15 p-10 text-center text-cream/50">Fixtures are published after the player auction.</p>}
      </div>
    </section>
  );
}
