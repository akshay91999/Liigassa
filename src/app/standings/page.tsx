import type { Metadata } from "next";
import { StandingsTable } from "@/Components/league/MatchCard";
import { PageActions, StandingsPdfButton } from "@/Components/league/PdfButtons";
import TornTitle from "@/Components/ui/TornTitle";
import { getLeagueView } from "@/lib/public/data";

export const metadata: Metadata = { title: "Standings", description: "Red Star Liigassa group tables and league standings.", alternates: { canonical: "/standings" } };
export const revalidate = 30;

export default async function StandingsPage() {
  let view: Awaited<ReturnType<typeof getLeagueView>> | null = null;
  try {
    view = await getLeagueView();
  } catch (e) {
    console.error("standings unavailable", (e as Error).message);
  }
  const teams = Object.fromEntries((view?.teams ?? []).map((t) => [t._id, t]));
  const tables = (view?.tables ?? []).filter((t) => t.rows.length);

  return (
    <section className="min-h-screen px-4 pt-28 pb-20 md:px-6">
      <div className="mx-auto max-w-5xl">
        <TornTitle eyebrow={view?.season.name ?? "Season 3"} title="The table" accent="3 for a win · 1 for a draw" />
        {tables.length > 0 && view && (
          <PageActions>
            <StandingsPdfButton tables={tables.map((t) => ({ title: t.title, rows: t.rows, qualify: t.qualify }))} teams={view.teams} seasonName={view.season.name} />
          </PageActions>
        )}
        <div className={`mt-8 grid gap-6 ${tables.length > 1 ? "lg:grid-cols-2" : ""}`}>
          {tables.map((t) => (
            <div key={t.key} className="border border-white/10 bg-ink-2 p-4 md:p-5">
              <h2 className="mb-3 font-display text-xl tracking-wide uppercase">{t.title}</h2>
              <StandingsTable rows={t.rows} teams={teams} compact={tables.length > 1} qualify={t.qualify} />
              {t.qualify ? <p className="mt-2 text-xs text-cream/50">Top {t.qualify} go through.</p> : null}
            </div>
          ))}
        </div>
        {tables.length === 0 && <p className="mt-10 border border-dashed border-white/15 p-10 text-center text-cream/50">Tables appear once groups or fixtures are set up.</p>}
        <p className="mt-4 text-xs text-cream/50">Tie-breakers: points, goal difference, goals scored. Knockout matches don&apos;t count toward tables.</p>
      </div>
    </section>
  );
}
