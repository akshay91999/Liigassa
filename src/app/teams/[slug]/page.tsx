import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connectDB } from "@/lib/mongodb";
import Player from "@/models/Player";
import { getMatches, getSeasonAndTeams } from "@/lib/public/data";
import { publicPlayer, PUBLIC_PLAYER_FIELDS } from "@/lib/serialize";
import SquadView from "./SquadView";
import JsonLd from "@/Components/JsonLd";
import { LEAGUE_REF, SITE_URL, abs } from "@/lib/site";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  try {
    const { teams } = await getSeasonAndTeams();
    const t = teams.find((x) => x.slug === slug);
    if (!t) return {};
    const description = `${t.name} squad, signings and results in Red Star Liigassa.`;
    return { title: t.name, description, alternates: { canonical: `/teams/${t.slug}` }, openGraph: { title: t.name, description, url: `/teams/${t.slug}`, images: [t.crest] } };
  } catch {
    return {};
  }
}

export default async function TeamPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { season, teams } = await getSeasonAndTeams();
  const team = teams.find((t) => t.slug === slug);
  if (!team) notFound();
  await connectDB();
  const [players, matches] = await Promise.all([
    Player.find({ teamId: team._id, status: "sold" }).select(PUBLIC_PLAYER_FIELDS).sort({ soldPrice: -1 }).lean(),
    getMatches(season.id),
  ]);
  const teamMatches = matches.filter((m) => m.homeTeamId === team._id || m.awayTeamId === team._id);
  const ld = {
    "@context": "https://schema.org",
    "@type": "SportsTeam",
    "@id": `${SITE_URL}/teams/${team.slug}#team`,
    name: team.name,
    url: `${SITE_URL}/teams/${team.slug}`,
    logo: abs(team.crest),
    sport: "Football",
    memberOf: LEAGUE_REF,
    athlete: players.map((p) => ({ "@type": "Person", name: p.fullname, url: `${SITE_URL}/players/${p._id}` })),
  };
  return (
    <>
    <JsonLd data={ld} />
    <SquadView
      team={team}
      teams={Object.fromEntries(teams.map((t) => [t._id, t]))}
      players={players.map(publicPlayer)}
      matches={teamMatches}
      seasonName={season.name}
    />
    </>
  );
}
