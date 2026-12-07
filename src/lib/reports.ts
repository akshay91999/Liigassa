"use client";

/** Downloadable PDF reports in the site's style: fixtures & results, standings, and full season stats. */
import { finish, heading, startReport, table, thumb } from "@/lib/pdf";
import { matchLabel, type PlayerStatLine, type StandingRow, type TeamStatLine } from "@/lib/league";
import type { PublicMatch } from "@/lib/public/data";

interface TeamLite { _id: string; name: string; crest?: string | null }
interface StageLite { _id: string; name: string; order: number; format: string; qualifyPerGroup?: number | null; groups: { _id: string; name: string }[] }

const stamp = () => new Date().toISOString().slice(0, 10);
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const today = () => new Date().toLocaleDateString("en-IN", { dateStyle: "medium" });

/** Crest thumbnails for every team, keyed by id. */
async function crests(teams: TeamLite[]) {
  const pairs = await Promise.all(teams.map(async (t) => [t._id, await thumb(t.crest, 96)] as const));
  return new Map(pairs);
}

export async function downloadFixturesPdf({ matches, teams, stages, seasonName = "Season 3" }: { matches: PublicMatch[]; teams: TeamLite[]; stages: StageLite[]; seasonName?: string }) {
  const name = (id: string) => teams.find((t) => t._id === id)?.name ?? "TBD";
  const crest = await crests(teams);
  const groupName = new Map(stages.flatMap((s) => s.groups.map((g) => [g._id, g.name] as const)));
  const played = matches.filter((m) => m.status === "ft").length;
  const r = await startReport({
    title: "Fixtures & results",
    eyebrow: `★ ★ ★  ${seasonName} · Red Star Liigassa`,
    subtitle: `${matches.length} matches · ${played} played · ${today()}`,
    landscape: true,
  });
  const score = (m: PublicMatch) => (m.status === "scheduled" ? "vs" : m.status === "postponed" ? "P - P" : `${m.homeScore} - ${m.awayScore}${m.status === "ft" ? "" : "  LIVE"}`);
  const section = async (title: string, ms: PublicMatch[]) => {
    if (!ms.length) return;
    await heading(r, title, `${ms.length} match${ms.length === 1 ? "" : "es"}`);
    await table(r, {
      head: ["Kick-off", "Round", "", "Home", "Score", "Away", "", "Venue"],
      rows: ms.map((m) => [when(m.kickoffAt), matchLabel(m, m.groupId ? groupName.get(m.groupId) : null), "", name(m.homeTeamId), score(m), name(m.awayTeamId), "", m.venue ?? ""]),
      images: { 2: ms.map((m) => crest.get(m.homeTeamId) ?? null), 6: ms.map((m) => crest.get(m.awayTeamId) ?? null) },
      gold: [4],
      align: { 3: "right", 4: "center" },
      widths: { 0: 118, 4: 62 },
    });
  };
  for (const s of [...stages].sort((a, b) => a.order - b.order)) await section(s.name, matches.filter((m) => m.stageId === s._id));
  await section(stages.length ? "Other matches" : "League", matches.filter((m) => !m.stageId));
  if (!matches.length) { await heading(r, "Fixtures"); await table(r, { head: ["Kick-off", "Home", "Away"], rows: [], empty: "No fixtures yet" }); }
  finish(r, `liigassa-fixtures-${stamp()}.pdf`);
}

export async function downloadStandingsPdf({ tables, teams, seasonName = "Season 3" }: {
  tables: { title: string; rows: StandingRow[]; qualify?: number | null }[]; teams: TeamLite[]; seasonName?: string;
}) {
  const name = (id: string) => teams.find((t) => t._id === id)?.name ?? "?";
  const crest = await crests(teams);
  const r = await startReport({ title: "Standings", eyebrow: `★ ★ ★  ${seasonName} · Red Star Liigassa`, subtitle: `3 points for a win · 1 for a draw · ${today()}` });
  for (const t of tables) {
    await heading(r, t.title, t.qualify ? `Gold bar: top ${t.qualify} go through` : undefined);
    await table(r, {
      head: ["#", "", "Team", "P", "W", "D", "L", "GF", "GA", "GD", "Pts", "Form"],
      rows: t.rows.map((x, i) => [String(i + 1), "", name(x.teamId), x.played, x.won, x.drawn, x.lost, x.gf, x.ga, x.gd > 0 ? `+${x.gd}` : x.gd, x.points, x.form.join(" ")]),
      images: { 1: t.rows.map((x) => crest.get(x.teamId) ?? null) },
      gold: [10],
      form: 11,
      highlight: t.qualify ? Array.from({ length: t.qualify }, (_, i) => i) : undefined,
      align: { 0: "center", 3: "center", 4: "center", 5: "center", 6: "center", 7: "center", 8: "center", 9: "center", 10: "center" },
      widths: { 0: 24, 11: 62 },
    });
  }
  finish(r, `liigassa-standings-${stamp()}.pdf`);
}

export async function downloadStatsPdf({ players, teamStats, playerInfo, teams, seasonName = "Season 3" }: {
  players: PlayerStatLine[];
  teamStats: TeamStatLine[];
  playerInfo: Record<string, { fullname: string; regNo: string | null; position: string; teamId: string | null; image?: string | null }>;
  teams: TeamLite[];
  seasonName?: string;
}) {
  const teamName = (id?: string | null) => (id ? teams.find((t) => t._id === id)?.name ?? "" : "");
  const pName = (id: string) => playerInfo[id]?.fullname ?? "Unknown player";
  const crest = await crests(teams);
  const r = await startReport({
    title: "Season stats",
    eyebrow: `★ ★ ★  ${seasonName} · Red Star Liigassa`,
    subtitle: `${players.length} players with stats · ${today()}`,
    landscape: true,
  });

  const boards: [keyof PlayerStatLine, string, string][] = [
    ["goals", "Golden boot", "Goals"],
    ["assists", "Playmaker", "Assists"],
    ["cleanSheets", "Golden glove", "Clean sheets"],
    ["motm", "Player of the match", "Awards"],
  ];
  for (const [key, title, unit] of boards) {
    const top = [...players].filter((p) => (p[key] as number) > 0).sort((a, b) => (b[key] as number) - (a[key] as number)).slice(0, 10);
    const photos = await Promise.all(top.map((p) => thumb(playerInfo[p.playerId]?.image, 96)));
    await heading(r, title, unit);
    await table(r, {
      head: ["#", "", "Player", "Pos", "", "Team", unit],
      rows: top.map((p, i) => [String(i + 1), "", pName(p.playerId), playerInfo[p.playerId]?.position ?? "", "", teamName(playerInfo[p.playerId]?.teamId), String(p[key])]),
      images: { 1: photos, 4: top.map((p) => crest.get(playerInfo[p.playerId]?.teamId ?? "") ?? null) },
      gold: [6],
      highlight: top.length ? [0] : undefined,
      align: { 0: "center", 6: "center" },
      widths: { 0: 24, 6: 70 },
      empty: "No one on the board yet",
    });
  }

  await heading(r, "All players", `${players.length} players`);
  await table(r, {
    head: ["Reg no", "Player", "Pos", "Team", "Goals", "Pens", "Assists", "Own goals", "Yellow", "Red", "Clean sheets", "MOTM"],
    rows: players.map((p) => {
      const info = playerInfo[p.playerId];
      return [info?.regNo ?? "", pName(p.playerId), info?.position?.slice(0, 3).toUpperCase() ?? "", teamName(info?.teamId), p.goals, p.penalties, p.assists, p.ownGoals, p.yellows, p.reds, p.cleanSheets, p.motm];
    }),
    gold: [4],
    align: Object.fromEntries([4, 5, 6, 7, 8, 9, 10, 11].map((i) => [i, "center" as const])),
    fontSize: 8,
  });

  const ts = [...teamStats].sort((a, b) => b.gf - a.gf);
  await heading(r, "Teams");
  await table(r, {
    head: ["", "Team", "P", "W", "D", "L", "GF", "GA", "Clean sheets", "Yellow", "Red"],
    rows: ts.map((t) => ["", teamName(t.teamId), t.played, t.won, t.drawn, t.lost, t.gf, t.ga, t.cleanSheets, t.yellows, t.reds]),
    images: { 0: ts.map((t) => crest.get(t.teamId) ?? null) },
    gold: [6],
    align: Object.fromEntries([2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => [i, "center" as const])),
  });
  finish(r, `liigassa-stats-${stamp()}.pdf`);
}
