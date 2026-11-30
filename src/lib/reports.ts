"use client";

/** Downloadable PDF reports: fixtures & results, standings, and full season stats. */
import { downloadReportPdf, type ReportSection } from "@/lib/pdf";
import { matchLabel, type PlayerStatLine, type StandingRow, type TeamStatLine } from "@/lib/league";
import type { PublicMatch } from "@/lib/public/data";

interface TeamLite { _id: string; name: string }
interface StageLite { _id: string; name: string; order: number; format: string; qualifyPerGroup?: number | null; groups: { _id: string; name: string }[] }

const stamp = () => new Date().toISOString().slice(0, 10);
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export function downloadFixturesPdf({ matches, teams, stages, seasonName = "Season 3" }: { matches: PublicMatch[]; teams: TeamLite[]; stages: StageLite[]; seasonName?: string }) {
  const name = (id: string) => teams.find((t) => t._id === id)?.name ?? "TBD";
  const groupName = new Map(stages.flatMap((s) => s.groups.map((g) => [g._id, g.name] as const)));
  const sections: ReportSection[] = [];
  const toRows = (ms: PublicMatch[]) => ms.map((m) => [
    when(m.kickoffAt),
    matchLabel(m, m.groupId ? groupName.get(m.groupId) : null),
    name(m.homeTeamId),
    m.status === "scheduled" ? "vs" : m.status === "postponed" ? "P-P" : `${m.homeScore} - ${m.awayScore}${m.status === "ft" ? "" : " (live)"}`,
    name(m.awayTeamId),
    m.venue ?? "",
  ]);
  const head = ["Kick-off", "Round", "Home", "Score", "Away", "Venue"];
  for (const s of [...stages].sort((a, b) => a.order - b.order)) {
    const ms = matches.filter((m) => m.stageId === s._id);
    if (ms.length) sections.push({ heading: s.name, head, rows: toRows(ms) });
  }
  const loose = matches.filter((m) => !m.stageId);
  if (loose.length) sections.push({ heading: stages.length ? "Other matches" : "League", head, rows: toRows(loose) });
  return downloadReportPdf({ title: `${seasonName} fixtures and results`, sections, filename: `liigassa-fixtures-${stamp()}.pdf`, landscape: true });
}

export function downloadStandingsPdf({ tables, teams, seasonName = "Season 3" }: {
  tables: { title: string; rows: StandingRow[]; qualify?: number | null }[]; teams: TeamLite[]; seasonName?: string;
}) {
  const name = (id: string) => teams.find((t) => t._id === id)?.name ?? "?";
  return downloadReportPdf({
    title: `${seasonName} standings`,
    filename: `liigassa-standings-${stamp()}.pdf`,
    sections: tables.map((t) => ({
      heading: t.title,
      head: ["#", "Team", "P", "W", "D", "L", "GF", "GA", "GD", "Pts", "Form"],
      rows: t.rows.map((r, i) => [String(i + 1), name(r.teamId), r.played, r.won, r.drawn, r.lost, r.gf, r.ga, r.gd > 0 ? `+${r.gd}` : r.gd, r.points, r.form.join(" ")].map(String)),
      highlight: t.qualify ? Array.from({ length: t.qualify }, (_, i) => i) : undefined,
      note: t.qualify ? `Highlighted: top ${t.qualify} go through.` : undefined,
    })),
  });
}

export function downloadStatsPdf({ players, teamStats, playerInfo, teams, seasonName = "Season 3" }: {
  players: PlayerStatLine[];
  teamStats: TeamStatLine[];
  playerInfo: Record<string, { fullname: string; regNo: string | null; position: string; teamId: string | null }>;
  teams: TeamLite[];
  seasonName?: string;
}) {
  const teamName = (id?: string | null) => (id ? teams.find((t) => t._id === id)?.name ?? "" : "");
  const pName = (id: string) => playerInfo[id]?.fullname ?? "Unknown player";
  const top = (key: keyof PlayerStatLine, label: string, n = 10) => {
    const rows = [...players].filter((p) => (p[key] as number) > 0).sort((a, b) => (b[key] as number) - (a[key] as number)).slice(0, n);
    return { heading: label, head: ["#", "Player", "Team", label.split(" ").pop()!], rows: rows.map((p, i) => [String(i + 1), pName(p.playerId), teamName(playerInfo[p.playerId]?.teamId), String(p[key])]) };
  };
  return downloadReportPdf({
    title: `${seasonName} stats`,
    filename: `liigassa-stats-${stamp()}.pdf`,
    landscape: true,
    sections: [
      top("goals", "Golden boot · Goals"),
      top("assists", "Playmaker · Assists"),
      top("cleanSheets", "Golden glove · Clean sheets"),
      top("motm", "Player of the match · Awards"),
      {
        heading: "All players",
        head: ["Reg no", "Player", "Pos", "Team", "Goals", "Pens", "Assists", "Own goals", "Yellow", "Red", "Clean sheets", "MOTM"],
        rows: players.map((p) => {
          const info = playerInfo[p.playerId];
          return [info?.regNo ?? "", pName(p.playerId), info?.position?.slice(0, 3).toUpperCase() ?? "", teamName(info?.teamId), p.goals, p.penalties, p.assists, p.ownGoals, p.yellows, p.reds, p.cleanSheets, p.motm].map(String);
        }),
      },
      {
        heading: "Teams",
        head: ["Team", "P", "W", "D", "L", "GF", "GA", "Clean sheets", "Yellow", "Red"],
        rows: [...teamStats].sort((a, b) => b.gf - a.gf).map((t) => [teamName(t.teamId), t.played, t.won, t.drawn, t.lost, t.gf, t.ga, t.cleanSheets, t.yellows, t.reds].map(String)),
      },
    ],
  });
}
