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
    .filter((r) => !r.stage || r.stage === "league")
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
