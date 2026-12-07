import type { Metadata } from "next";
import MatchCard from "@/Components/league/MatchCard";
import { FixturesPdfButton, PageActions } from "@/Components/league/PdfButtons";
import TornTitle from "@/Components/ui/TornTitle";
import { getLeagueView, type PublicMatch } from "@/lib/public/data";
import { matchLabel } from "@/lib/league";

export const metadata: Metadata = { title: "Fixtures and results", description: "Every Red Star Liigassa match: groups, knockouts, kick-off times, live scores and results.", alternates: { canonical: "/fixtures" } };
export const revalidate = 30;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-10">
      <p className="mb-3 flex items-center gap-3 font-cond text-sm tracking-[0.3em] text-gold uppercase"><span className="h-[2px] w-8 bg-gold" />{title}</p>
      {children}
    </div>
  );
}

export default async function FixturesPage() {
  let view: Awaited<ReturnType<typeof getLeagueView>> | null = null;
  try {
    view = await getLeagueView();
  } catch (e) {
    console.error("fixtures unavailable", (e as Error).message);
  }
  const teams = Object.fromEntries((view?.teams ?? []).map((t) => [t._id, t]));
  const matches = view?.matches ?? [];
  const stages = view?.stages ?? [];
  const groupName = new Map(stages.flatMap((s) => s.groups.map((g) => [g._id, g.name] as const)));
  const live = matches.filter((m) => m.status === "live" || m.status === "ht");
  const cards = (ms: PublicMatch[]) => (
    <div className="grid gap-3 md:grid-cols-2">
      {ms.map((m) => <MatchCard key={m._id} match={m} teams={teams} label={matchLabel(m, m.groupId ? groupName.get(m.groupId) : null)} />)}
    </div>
  );
  const byMatchday = (ms: PublicMatch[]) => {
    const days = new Map<number, PublicMatch[]>();
    ms.forEach((m) => days.set(m.matchday, [...(days.get(m.matchday) ?? []), m]));
    return [...days.entries()].sort((a, b) => a[0] - b[0]);
  };
  const loose = matches.filter((m) => !m.stageId);

  return (
    <section className="min-h-screen px-4 pt-28 pb-20 md:px-6">
      <div className="mx-auto max-w-5xl">
        <TornTitle eyebrow={view?.season.name ?? "Season 3"} title="Fixtures" accent="Results and kick-offs" />
        {matches.length > 0 && view && (
          <PageActions><FixturesPdfButton matches={matches} teams={view.teams} stages={stages} seasonName={view.season.name} /></PageActions>
        )}

        {live.length > 0 && <Section title="● Live now">{cards(live)}</Section>}

        {stages.map((s) => {
          const ms = matches.filter((m) => m.stageId === s._id);
          if (!ms.length) return null;
          if (s.format === "knockout") return <Section key={s._id} title={s.name}>{cards(ms)}</Section>;
          return (
            <div key={s._id}>
              {byMatchday(ms).map(([day, dms]) => <Section key={`${s._id}-${day}`} title={`${s.name} · Matchday ${day}`}>{cards(dms)}</Section>)}
            </div>
          );
        })}

        {loose.length > 0 && byMatchday(loose.filter((m) => m.stage === "league" || m.stage === "group")).map(([day, dms]) => (
          <Section key={`league-${day}`} title={`Matchday ${day}`}>{cards(dms)}</Section>
        ))}
        {loose.filter((m) => m.stage !== "league" && m.stage !== "group").length > 0 && (
          <Section title="Knockouts">{cards(loose.filter((m) => m.stage !== "league" && m.stage !== "group"))}</Section>
        )}

        {matches.length === 0 && <p className="mt-12 border border-dashed border-white/15 p-10 text-center text-cream/50">Fixtures are published after the player auction.</p>}
      </div>
    </section>
  );
}
