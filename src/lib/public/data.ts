import "server-only";
import { cache } from "react";
import { connectDB } from "@/lib/mongodb";
import Player, { PUBLIC_STATUSES } from "@/models/Player";
import { Team, currentSeason, Season } from "@/models/League";
import { Match } from "@/models/Match";
import { AuctionSession } from "@/models/Auction";
import { Album, News, Sponsor } from "@/models/Content";
import { publicPlayer, PUBLIC_PLAYER_FIELDS } from "@/lib/serialize";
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
      heroImage: season.heroImage || null,
      heroCaption: season.heroCaption || null,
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
  _id: string; matchday: number; stage: string; stageId: string | null; groupId: string | null; round: string | null;
  homeTeamId: string; awayTeamId: string;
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
    stageId: m.stageId ? String(m.stageId) : null,
    groupId: m.groupId ? String(m.groupId) : null,
    round: m.round ?? null,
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

/** All matches of a season. Wrapped in React `cache` so one render asks the database once. */
export const getMatches = cache(async (seasonId: string) => {
  await connectDB();
  const ms = await Match.find({ seasonId }).sort({ kickoffAt: 1 }).lean();
  return ms.map(serializeMatch);
});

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
  const players = ids.size ? await Player.find({ _id: { $in: [...ids] } }).select(PUBLIC_PLAYER_FIELDS).lean() : [];
  const byId = Object.fromEntries(players.map((p) => [String(p._id), publicPlayer(p)]));
  return { boards, players: byId };
}

export async function getPublicPlayers(filter: Record<string, unknown> = {}) {
  await connectDB();
  const ps = await Player.find({ status: { $in: PUBLIC_STATUSES }, ...filter }).select(PUBLIC_PLAYER_FIELDS).sort({ createdAt: -1 }).lean();
  return ps.map(publicPlayer);
}

export async function getHomeData() {
  const { season, teams } = await getSeasonAndTeams();
  const [registered, approved, featured, matches, session, prevChampion, sponsors, news, galleryPhotos, league] = await Promise.all([
    Player.estimatedDocumentCount(),
    Player.countDocuments({ status: { $in: PUBLIC_STATUSES } }),
    Player.find({ status: { $in: PUBLIC_STATUSES } }).select(PUBLIC_PLAYER_FIELDS).sort({ soldPrice: -1, createdAt: -1 }).limit(8).lean(),
    getMatches(season.id),
    AuctionSession.findOne({ seasonId: season.id }).select("status").lean(),
    Season.findOne({ isCurrent: false, championName: { $nin: [null, ""] } }).sort({ number: -1 }).select("name championName").lean(),
    Sponsor.find({ active: true }).sort({ order: 1, name: 1 }).lean(),
    News.find({ published: true }).sort({ publishedAt: -1 }).limit(3).select("slug title excerpt cover publishedAt").lean(),
    latestGalleryPhotos(),
    getLeagueView().catch(() => null),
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
    standings: homeTable(league, teams.map((t) => t._id), results, names),
    auctionStatus: session?.status ?? "setup",
    champion: prevChampion ? { team: prevChampion.championName!, season: prevChampion.name } : null,
    hero: season.heroImage
      ? { image: season.heroImage, caption: season.heroCaption }
      // Default: Season 1's champions with the trophy, under the floodlights.
      : { image: DEFAULT_HERO, caption: season.heroCaption ?? "Season 1 champions · United FC Anthoor" },
    galleryPhotos,
    sponsors: sponsors.map((x) => ({ name: x.name, logo: x.logo, url: x.url ?? null, tier: x.tier })),
    news: news.map((n) => ({ slug: n.slug, title: n.title, excerpt: n.excerpt, cover: n.cover ?? null, publishedAt: n.publishedAt?.toISOString() ?? null })),
  };
}

export const DEFAULT_HERO = "/previousseason/prevseason2.jpeg";

/** Six photos from the newest published album (falls back to the bundled Season 1 photos). */
async function latestGalleryPhotos(): Promise<string[]> {
  const album = await Album.findOne({ published: true, "photos.0": { $exists: true } }).sort({ seasonName: -1, createdAt: -1 }).select({ photos: { $slice: 6 } }).lean();
  const urls = album?.photos.map((p) => p.url).filter(Boolean) ?? [];
  return urls.length ? urls.slice(0, 6) : [10, 3, 7, 12, 16, 5].map((n) => `/previousseason/prevseason${n}.jpeg`);
}

/* ───────────── League view: stages, tables, full stats ───────────── */

export interface LeagueTable {
  key: string;
  title: string;
  stageName: string | null;
  rows: import("@/lib/league").StandingRow[];
  qualify: number | null;
}

/** Everything the fixtures/standings pages need: stages, matches and one table per group (plus a plain league table for matches without a stage). */
export async function getLeagueView() {
  const { season, teams } = await getSeasonAndTeams();
  const { getStages, groupTables } = await import("@/lib/fixtures");
  const [stages, matches] = await Promise.all([getStages(season.id), getMatches(season.id)]);
  const names = Object.fromEntries(teams.map((t) => [t._id, t.name]));
  const tables: LeagueTable[] = [];
  for (const s of stages) {
    if (s.format !== "groups") continue;
    for (const t of groupTables(s, matches, names)) {
      tables.push({ key: `${s._id}:${t.group._id}`, title: stages.length > 1 || s.groups.length > 1 ? `${s.name} · ${t.group.name}` : s.name, stageName: s.name, rows: t.rows, qualify: s.qualifyPerGroup });
    }
  }
  const loose = matches.filter((m) => !m.stageId && (m.stage === "league" || m.stage === "group"));
  if (loose.length || !stages.length) {
    tables.push({ key: "league", title: "League", stageName: null, rows: computeStandings(teams.map((t) => t._id), loose.filter((m) => m.status === "ft"), names), qualify: null });
  }
  return { season, teams, stages, matches, tables };
}

/** Every player's and team's season totals, with the player details needed to show them. */
export async function getFullStats(seasonId: string) {
  const { seasonStats } = await import("@/lib/league");
  const matches = await getMatches(seasonId);
  const stats = seasonStats(matches);
  const ids = stats.players.map((p) => p.playerId);
  await connectDB();
  const players = await Player.find({ _id: { $in: ids } }).select("fullname regNo position teamId image cutout").lean();
  const playerInfo = Object.fromEntries(players.map((p) => [String(p._id), {
    fullname: p.fullname, regNo: p.regNo ?? null, position: normalizePos(p.position), teamId: p.teamId ? String(p.teamId) : null, image: p.cutout || p.image,
  }]));
  return { ...stats, playerInfo };
}

const normalizePos = (p: string) => (p === "Keeper" ? "Goalkeeper" : p);

/** Home page mini table: the latest group table with results, else the plain league table. */
function homeTable(league: { tables: LeagueTable[] } | null, teamIds: string[], results: PublicMatch[], names: Record<string, string>) {
  const played = league?.tables.filter((t) => t.rows.some((r) => r.played > 0)) ?? [];
  const pick = played[played.length - 1];
  if (pick && pick.key !== "league") return pick.rows.slice(0, 5);
  return computeStandings(teamIds, results.filter((m) => !m.stageId), names).slice(0, 5);
}
