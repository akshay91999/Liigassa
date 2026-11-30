/** Pure league calculations: standings, round-robin fixtures, leaderboards. */

export interface ResultLike {
  homeTeamId: string;
  awayTeamId: string;
  homeScore: number;
  awayScore: number;
  kickoffAt: string | Date;
  stage?: string;
}

export interface StandingRow {
  teamId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  form: ("W" | "D" | "L")[];
}

export function computeStandings(teamIds: string[], results: ResultLike[], names: Record<string, string> = {}): StandingRow[] {
  const rows = new Map<string, StandingRow>(
    teamIds.map((id) => [id, { teamId: id, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, gd: 0, points: 0, form: [] }])
  );
  const ordered = results
    .filter((r) => !r.stage || r.stage === "league" || r.stage === "group")
    .sort((a, b) => +new Date(a.kickoffAt) - +new Date(b.kickoffAt));
  for (const r of ordered) {
    const h = rows.get(r.homeTeamId);
    const a = rows.get(r.awayTeamId);
    if (!h || !a) continue;
    h.played++; a.played++;
    h.gf += r.homeScore; h.ga += r.awayScore;
    a.gf += r.awayScore; a.ga += r.homeScore;
    if (r.homeScore > r.awayScore) { h.won++; a.lost++; h.points += 3; h.form.push("W"); a.form.push("L"); }
    else if (r.homeScore < r.awayScore) { a.won++; h.lost++; a.points += 3; a.form.push("W"); h.form.push("L"); }
    else { h.drawn++; a.drawn++; h.points++; a.points++; h.form.push("D"); a.form.push("D"); }
  }
  return [...rows.values()]
    .map((r) => ({ ...r, gd: r.gf - r.ga, form: r.form.slice(-5) }))
    .sort((x, y) => y.points - x.points || y.gd - x.gd || y.gf - x.gf || (names[x.teamId] ?? "").localeCompare(names[y.teamId] ?? ""));
}

/** Circle-method round robin. Returns matchdays of [home, away] pairs; odd team counts get a bye. */
export function roundRobin<T>(teams: T[], doubleRound = false): [T, T][][] {
  const list: (T | null)[] = [...teams];
  if (list.length % 2) list.push(null);
  const n = list.length;
  const days: [T, T][][] = [];
  for (let d = 0; d < n - 1; d++) {
    const day: [T, T][] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = list[i], b = list[n - 1 - i];
      if (a !== null && b !== null) day.push(d % 2 === 0 ? [a, b] : [b, a]);
    }
    days.push(day);
    list.splice(1, 0, list.pop()!); // rotate all but the first
  }
  return doubleRound ? [...days, ...days.map((day) => day.map(([a, b]) => [b, a] as [T, T]))] : days;
}

export interface EventLike {
  type: string;
  playerId?: string | null;
  assistPlayerId?: string | null;
}

export interface Leaderboards {
  goals: Map<string, number>;
  assists: Map<string, number>;
  yellows: Map<string, number>;
  reds: Map<string, number>;
  cleanSheets: Map<string, number>;
  motm: Map<string, number>;
}

export function computeLeaderboards(matches: { events: EventLike[]; cleanSheetKeepers?: string[]; motmPlayerId?: string | null }[]): Leaderboards {
  const lb: Leaderboards = { goals: new Map(), assists: new Map(), yellows: new Map(), reds: new Map(), cleanSheets: new Map(), motm: new Map() };
  const inc = (m: Map<string, number>, id?: string | null) => { if (id) m.set(id, (m.get(id) ?? 0) + 1); };
  for (const m of matches) {
    for (const e of m.events) {
      if (e.type === "goal" || e.type === "penalty_goal") { inc(lb.goals, e.playerId); inc(lb.assists, e.assistPlayerId); }
      if (e.type === "yellow") inc(lb.yellows, e.playerId);
      if (e.type === "red") inc(lb.reds, e.playerId);
    }
    m.cleanSheetKeepers?.forEach((k) => inc(lb.cleanSheets, k));
    inc(lb.motm, m.motmPlayerId);
  }
  return lb;
}

export function topN(m: Map<string, number>, n = 10) {
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([id, value]) => ({ id, value }));
}

/* ───────────── Fixture building blocks (pure, tested) ───────────── */

/** yyyy-mm-dd plus N days, calendar-safe (no timezone drift). */
export function addDays(ymd: string, n: number) {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export interface ScheduleOptions {
  startDate: string; // yyyy-mm-dd
  kickoffTimes: string[]; // "19:00" — games per match night
  daysBetween: number; // days between match nights
  utcOffset?: string; // default IST
}

/**
 * Round-robin fixtures for one group, spread over match nights:
 * `kickoffTimes.length` games per night, `daysBetween` days apart.
 * `firstMatchday`/`firstDayOffset` let several groups share one calendar.
 */
export function scheduleRoundRobin<T>(teams: T[], legs: 1 | 2, opts: ScheduleOptions, firstDayOffset = 0) {
  const days = roundRobin(teams, legs === 2);
  const out: { matchday: number; home: T; away: T; kickoffAt: Date }[] = [];
  let offset = firstDayOffset;
  const tz = opts.utcOffset ?? "+05:30";
  days.forEach((games, d) => {
    games.forEach(([home, away], i) => {
      const slot = i % opts.kickoffTimes.length;
      if (i > 0 && slot === 0) offset += opts.daysBetween;
      out.push({ matchday: d + 1, home, away, kickoffAt: new Date(`${addDays(opts.startDate, offset)}T${opts.kickoffTimes[slot]}:00${tz}`) });
    });
    offset += opts.daysBetween;
  });
  return { fixtures: out, nextDayOffset: offset };
}

/** Deals teams into `n` groups like cards (A, B, C, A, B, C…), so sizes differ by at most one. */
export function splitIntoGroups<T>(teams: T[], n: number): T[][] {
  const groups: T[][] = Array.from({ length: Math.max(1, n) }, () => []);
  teams.forEach((t, i) => groups[i % groups.length].push(t));
  return groups;
}

/**
 * Qualifiers from several group tables, ordered by finishing position across groups:
 * A1, B1, C1, A2, B2, C2… (a common seeding order for the next round).
 */
export function pickQualifiers(tables: { teamId: string }[][], topN: number): string[] {
  const out: string[] = [];
  for (let pos = 0; pos < topN; pos++) for (const t of tables) if (t[pos]) out.push(t[pos].teamId);
  return out;
}

export const KIND_LABEL: Record<string, string> = {
  league: "Matchday", group: "Matchday", round16: "Round of 16", quarter: "Quarter-final",
  semi: "Semi-final", third: "Third place", final: "Final", other: "Match",
};

/** What to call a match on fixture lists and cards. */
export function matchLabel(m: { stage: string; matchday: number; round?: string | null }, groupName?: string | null) {
  if (m.round) return m.round;
  if (m.stage === "league" || m.stage === "group") return `${groupName ? `${groupName} · ` : ""}Matchday ${m.matchday}`;
  return KIND_LABEL[m.stage] ?? "Match";
}

/**
 * Fixtures for several groups at once, interleaved like a real tournament:
 * matchday 1 of every group is played first (sharing match nights), then matchday 2, …
 */
export function scheduleGroups<T>(groups: { id: string; teams: T[] }[], legs: 1 | 2, opts: ScheduleOptions) {
  const perGroup = groups.map((g) => ({ id: g.id, days: roundRobin(g.teams, legs === 2) }));
  const maxDays = Math.max(0, ...perGroup.map((g) => g.days.length));
  const out: { groupId: string; matchday: number; home: T; away: T; kickoffAt: Date }[] = [];
  const tz = opts.utcOffset ?? "+05:30";
  let offset = 0;
  for (let d = 0; d < maxDays; d++) {
    const games = perGroup.flatMap((g) => (g.days[d] ?? []).map(([home, away]) => ({ groupId: g.id, home, away })));
    games.forEach((g, i) => {
      const slot = i % opts.kickoffTimes.length;
      if (i > 0 && slot === 0) offset += opts.daysBetween;
      out.push({ ...g, matchday: d + 1, kickoffAt: new Date(`${addDays(opts.startDate, offset)}T${opts.kickoffTimes[slot]}:00${tz}`) });
    });
    if (games.length) offset += opts.daysBetween;
  }
  return out;
}

/* ───────────── Full season stats (every player, every team) ───────────── */

export interface PlayerStatLine {
  playerId: string;
  goals: number;
  penalties: number;
  assists: number;
  ownGoals: number;
  yellows: number;
  reds: number;
  cleanSheets: number;
  motm: number;
  penaltyMisses: number;
}

export interface TeamStatLine {
  teamId: string;
  played: number; won: number; drawn: number; lost: number;
  gf: number; ga: number; cleanSheets: number; yellows: number; reds: number;
}

type StatMatch = {
  homeTeamId: string; awayTeamId: string; homeScore: number; awayScore: number; status: string;
  events: { type: string; teamId: string; playerId?: string | null; assistPlayerId?: string | null }[];
  cleanSheetKeepers?: string[]; motmPlayerId?: string | null;
};

/** Every player's and team's totals from match events (live and finished matches; results from finished ones). */
export function seasonStats(matches: StatMatch[]) {
  const players = new Map<string, PlayerStatLine>();
  const teams = new Map<string, TeamStatLine>();
  const P = (id?: string | null) => {
    if (!id) return null;
    if (!players.has(id)) players.set(id, { playerId: id, goals: 0, penalties: 0, assists: 0, ownGoals: 0, yellows: 0, reds: 0, cleanSheets: 0, motm: 0, penaltyMisses: 0 });
    return players.get(id)!;
  };
  const T = (id: string) => {
    if (!teams.has(id)) teams.set(id, { teamId: id, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, cleanSheets: 0, yellows: 0, reds: 0 });
    return teams.get(id)!;
  };
  for (const m of matches) {
    if (!["live", "ht", "ft"].includes(m.status)) continue;
    for (const e of m.events) {
      const p = P(e.playerId);
      if (e.type === "goal" || e.type === "penalty_goal") {
        if (p) { p.goals++; if (e.type === "penalty_goal") p.penalties++; }
        const a = P(e.assistPlayerId);
        if (a && e.type === "goal") a.assists++;
      }
      if (e.type === "own_goal" && p) p.ownGoals++;
      if (e.type === "penalty_miss" && p) p.penaltyMisses++;
      if (e.type === "yellow") { if (p) p.yellows++; T(e.teamId).yellows++; }
      if (e.type === "red") { if (p) p.reds++; T(e.teamId).reds++; }
    }
    m.cleanSheetKeepers?.forEach((k) => P(k)!.cleanSheets++);
    const motm = P(m.motmPlayerId);
    if (motm) motm.motm++;
    if (m.status !== "ft") continue;
    const h = T(m.homeTeamId), a = T(m.awayTeamId);
    h.played++; a.played++;
    h.gf += m.homeScore; h.ga += m.awayScore; a.gf += m.awayScore; a.ga += m.homeScore;
    if (m.awayScore === 0) h.cleanSheets++;
    if (m.homeScore === 0) a.cleanSheets++;
    if (m.homeScore > m.awayScore) { h.won++; a.lost++; } else if (m.homeScore < m.awayScore) { a.won++; h.lost++; } else { h.drawn++; a.drawn++; }
  }
  const byImpact = (x: PlayerStatLine, y: PlayerStatLine) => y.goals - x.goals || y.assists - x.assists || y.motm - x.motm || y.cleanSheets - x.cleanSheets;
  return { players: [...players.values()].sort(byImpact), teams: [...teams.values()] };
}
