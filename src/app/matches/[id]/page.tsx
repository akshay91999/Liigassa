import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Types } from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { Match } from "@/models/Match";
import { getSeasonAndTeams, serializeMatch } from "@/lib/public/data";
import MatchCentre from "./MatchCentre";

export const dynamic = "force-dynamic";

async function load(id: string) {
  if (!Types.ObjectId.isValid(id)) return null;
  await connectDB();
  const m = await Match.findById(id).lean();
  if (!m) return null;
  const { teams } = await getSeasonAndTeams();
  return { match: serializeMatch(m), teams: Object.fromEntries(teams.map((t) => [t._id, t])) };
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const d = await load((await params).id).catch(() => null);
  if (!d) return {};
  const h = d.teams[d.match.homeTeamId]?.name, a = d.teams[d.match.awayTeamId]?.name;
  const score = d.match.status === "scheduled" ? "vs" : `${d.match.homeScore}–${d.match.awayScore}`;
  return { title: `${h} ${score} ${a}`, description: `Live score, goals and cards: ${h} v ${a} in Red Star Liigassa.`, alternates: { canonical: `/matches/${d.match._id}` } };
}

export default async function MatchPage({ params }: { params: Promise<{ id: string }> }) {
  const d = await load((await params).id);
  if (!d) notFound();
  const h = d.teams[d.match.homeTeamId], a = d.teams[d.match.awayTeamId];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SportsEvent",
    name: `${h?.name} v ${a?.name}`,
    sport: "Football",
    startDate: d.match.kickoffAt,
    eventStatus: d.match.status === "postponed" ? "https://schema.org/EventPostponed" : "https://schema.org/EventScheduled",
    location: { "@type": "Place", name: d.match.venue ?? "Anthoor", address: "Anthoor, Kerala, India" },
    homeTeam: { "@type": "SportsTeam", name: h?.name },
    awayTeam: { "@type": "SportsTeam", name: a?.name },
    organizer: { "@type": "SportsOrganization", name: "Red Star Thaliyil" },
    superEvent: { "@type": "SportsEvent", name: "Red Star Liigassa" },
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    url: `${process.env.NEXT_PUBLIC_SITE_URL || "https://liigassa.online"}/matches/${d.match._id}`,
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <MatchCentre initial={d.match} teams={d.teams} />
    </>
  );
}
