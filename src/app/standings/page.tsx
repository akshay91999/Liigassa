import type { Metadata } from "next";
import { StandingsTable } from "@/Components/league/MatchCard";
import TornTitle from "@/Components/ui/TornTitle";
import { getSeasonAndTeams, getStandings } from "@/lib/public/data";
import type { StandingRow } from "@/lib/league";

export const metadata: Metadata = { title: "Standings", description: "The Red Star Liigassa league table." };
export const revalidate = 30;

export default async function StandingsPage() {
  let rows: StandingRow[] = [];
  let teams: Awaited<ReturnType<typeof getSeasonAndTeams>>["teams"] = [];
  let seasonName = "Season 3";
  try {
    const st = await getSeasonAndTeams();
    teams = st.teams;
    seasonName = st.season.name;
    rows = await getStandings(st.season.id, teams.map((t) => t._id), Object.fromEntries(teams.map((t) => [t._id, t.name])));
  } catch (e) {
    console.error("standings unavailable", (e as Error).message);
  }
  return (
    <section className="min-h-screen px-4 pt-28 pb-20 md:px-6">
      <div className="mx-auto max-w-5xl">
        <TornTitle eyebrow={seasonName} title="The table" accent="3 for a win · 1 for a draw" />
        <div className="mt-10 border border-white/10 bg-ink-2 p-4 md:p-6">
          {rows.length ? <StandingsTable rows={rows} teams={Object.fromEntries(teams.map((t) => [t._id, t]))} /> : <p className="p-6 text-center text-cream/50">No teams yet.</p>}
        </div>
        <p className="mt-3 text-xs text-cream/50">Tie-breakers: points, goal difference, goals scored. League matches only.</p>
      </div>
    </section>
  );
}
