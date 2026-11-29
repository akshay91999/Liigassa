import "server-only";
import { cache } from "react";
import { connectDB } from "@/lib/mongodb";
import Player, { PUBLIC_STATUSES } from "@/models/Player";
import { Team, currentSeason, Season } from "@/models/League";
import { Match } from "@/models/Match";
import { AuctionSession } from "@/models/Auction";
import { News, Sponsor } from "@/models/Content";
import { publicPlayer } from "@/lib/serialize";
import { computeStandings, computeLeaderboards, topN } from "@/lib/league";

export const getSeasonAndTeams = cache(async () => {
  await connectDB();
  const season = await currentSeason();
  const teams = await Team.find({ seasonId: season._id }).sort({ name: 1 }).lean();
  return {
    season: {
      id: String(season._id), name: season.name, slug: season.slug, status: season.status,
      registrationOpen: season.registrationOpen,
      registrationCloseAt: season.registrationCloseAt?.toISOString() ?? null,
      auctionAt: season.auctionAt?.toISOString() ?? null,
      kickoffAt: season.kickoffAt?.toISOString() ?? null,
    },
    teams: teams.map((t) => ({
      _id: String(t._id), name: t.name, slug: t.slug, crest: t.crest, primaryColor: t.primaryColor,
      purseTotal: t.purseTotal, purseRemaining: t.purseRemaining, squadMax: t.squadMax,
    })),
  };
});
export type PublicTeam = Awaited<ReturnType<typeof getSeasonAndTeams>>["teams"][number];

export interface PublicMatchEvent {
  _id: string; minute: number; type: string; teamId: string;
  playerId: string | null; assistPlayerId: string | null; note: string | null;
}
export interface PublicMatch {
  _id: string; matchday: number; stage: string; homeTeamId: string; awayTeamId: string;
  kickoffAt: string; venue: string | null; status: string; homeScore: number; awayScore: number;
  motmPlayerId: string | null; version: number; events: PublicMatchEvent[];
  cleanSheetKeepers: string[]; report: string | null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function serializeMatch(m: Record<string, any>): PublicMatch {
  return {
    _id: String(m._id),
    matchday: m.matchday,
    stage: m.stage,
    homeTeamId: String(m.homeTeamId),
    awayTeamId: String(m.awayTeamId),
    kickoffAt: new Date(m.kickoffAt).toISOString(),
    venue: m.venue ?? null,
    status: m.status,
    homeScore: m.homeScore,
    awayScore: m.awayScore,
    motmPlayerId: m.motmPlayerId ? String(m.motmPlayerId) : null,
    version: m.version ?? 0,
    events: (m.events ?? []).map((e: Record<string, unknown>) => ({
      _id: String(e._id), minute: e.minute as number, type: e.type as string, teamId: String(e.teamId),
      playerId: e.playerId ? String(e.playerId) : null, assistPlayerId: e.assistPlayerId ? String(e.assistPlayerId) : null,
      note: (e.note as string) ?? null,
    })),
    cleanSheetKeepers: (m.cleanSheetKeepers ?? []).map(String),
    report: m.report ?? null,
  };
}

export async function getMatches(seasonId: string) {
  await connectDB();
  const ms = await Match.find({ seasonId }).sort({ kickoffAt: 1 }).lean();
  return ms.map(serializeMatch);
}

export async function getStandings(seasonId: string, teamIds: string[], names: Record<string, string>) {
  const ms = await getMatches(seasonId);
  return computeStandings(teamIds, ms.filter((m) => m.status === "ft"), names);
}

export async function getLeaders(seasonId: string, n = 10) {
  const ms = (await getMatches(seasonId)).filter((m) => m.status === "ft" || m.status === "live" || m.status === "ht");
  const lb = computeLeaderboards(ms);
  const ids = new Set<string>();
  const boards = {
    goals: topN(lb.goals, n), assists: topN(lb.assists, n), cleanSheets: topN(lb.cleanSheets, n),
    motm: topN(lb.motm, n), yellows: topN(lb.yellows, n), reds: topN(lb.reds, n),
  };
  Object.values(boards).forEach((b) => b.forEach((x) => ids.add(x.id)));
  const players = await Player.find({ _id: { $in: [...ids] } }).lean();
  const byId = Object.fromEntries(players.map((p) => [String(p._id), publicPlayer(p)]));
  return { boards, players: byId };
}

export async function getPublicPlayers(filter: Record<string, unknown> = {}) {
  await connectDB();
  const ps = await Player.find({ status: { $in: PUBLIC_STATUSES }, ...filter }).sort({ createdAt: -1 }).lean();
  return ps.map(publicPlayer);
}

export async function getHomeData() {
  const { season, teams } = await getSeasonAndTeams();
  const [registered, approved, featured, matches, session, prevChampion, sponsors, news] = await Promise.all([
    Player.countDocuments({}),
    Player.countDocuments({ status: { $in: PUBLIC_STATUSES } }),
    Player.find({ status: { $in: PUBLIC_STATUSES } }).sort({ soldPrice: -1, createdAt: -1 }).limit(8).lean(),
    getMatches(season.id),
    AuctionSession.findOne({ seasonId: season.id }).select("status").lean(),
    Season.findOne({ isCurrent: false, champion: { $exists: true } }).sort({ year: -1 }).populate<{ champion: { name: string } }>("champion", "name").lean(),
    Sponsor.find({ active: true }).sort({ order: 1, name: 1 }).lean(),
    News.find({ published: true }).sort({ publishedAt: -1 }).limit(3).select("slug title excerpt cover publishedAt").lean(),
  ]);
  const names = Object.fromEntries(teams.map((t) => [t._id, t.name]));
  const results = matches.filter((m) => m.status === "ft");
  return {
    season,
    teams,
    counts: { registered, approved, teams: teams.length, matches: results.length, goals: results.reduce((s, m) => s + m.homeScore + m.awayScore, 0) },
    featured: featured.map(publicPlayer),
    upcoming: matches.filter((m) => m.status === "scheduled" || m.status === "live" || m.status === "ht").slice(0, 4),
    latest: results.slice(-3).reverse(),
    standings: computeStandings(teams.map((t) => t._id), results, names).slice(0, 5),
    auctionStatus: session?.status ?? "setup",
    champion: prevChampion?.champion?.name ?? "United FC Anthoor",
    sponsors: sponsors.map((x) => ({ name: x.name, logo: x.logo, url: x.url ?? null, tier: x.tier })),
    news: news.map((n) => ({ slug: n.slug, title: n.title, excerpt: n.excerpt, cover: n.cover ?? null, publishedAt: n.publishedAt?.toISOString() ?? null })),
  };
}
