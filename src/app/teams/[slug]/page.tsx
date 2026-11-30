import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connectDB } from "@/lib/mongodb";
import Player from "@/models/Player";
import { getMatches, getSeasonAndTeams } from "@/lib/public/data";
import { publicPlayer, PUBLIC_PLAYER_FIELDS } from "@/lib/serialize";
import SquadView from "./SquadView";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  try {
    const { teams } = await getSeasonAndTeams();
    const t = teams.find((x) => x.slug === slug);
    return t ? { title: t.name, description: `${t.name} squad, signings and results in Red Star Liigassa.`, openGraph: { images: [t.crest] } } : {};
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
  return (
    <SquadView
      team={team}
      teams={Object.fromEntries(teams.map((t) => [t._id, t]))}
      players={players.map(publicPlayer)}
      matches={teamMatches}
      seasonName={season.name}
    />
  );
}
