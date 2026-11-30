import { describe, expect, it } from "vitest";
import { computeLeaderboards, computeStandings, roundRobin, topN } from "@/lib/league";
import { scoreFromEvents } from "@/models/Match";

describe("roundRobin", () => {
  it("every team plays every other exactly once", () => {
    for (const n of [4, 7, 8]) {
      const teams = Array.from({ length: n }, (_, i) => `T${i}`);
      const days = roundRobin(teams);
      const pairs = days.flat().map(([a, b]) => [a, b].sort().join("-"));
      expect(new Set(pairs).size).toBe((n * (n - 1)) / 2);
      expect(pairs.length).toBe((n * (n - 1)) / 2);
      // no team twice on the same matchday
      for (const d of days) expect(new Set(d.flat()).size).toBe(d.length * 2);
    }
  });
  it("double round flips home and away", () => {
    const days = roundRobin(["A", "B"], true);
    expect(days).toEqual([[["A", "B"]], [["B", "A"]]]);
  });
});

describe("standings", () => {
  const r = (h: string, a: string, hs: number, as: number, day: number) => ({ homeTeamId: h, awayTeamId: a, homeScore: hs, awayScore: as, kickoffAt: `2026-01-0${day}` });
  it("orders by points, goal difference, goals scored", () => {
    const rows = computeStandings(["A", "B", "C"], [r("A", "B", 2, 0, 1), r("B", "C", 1, 1, 2), r("C", "A", 3, 1, 3)]);
    expect(rows.map((x) => x.teamId)).toEqual(["C", "A", "B"]);
    expect(rows[0]).toMatchObject({ played: 2, won: 1, drawn: 1, points: 4, gf: 4, ga: 2, gd: 2, form: ["D", "W"] });
  });
  it("ignores knockout matches", () => {
    const rows = computeStandings(["A", "B"], [{ ...r("A", "B", 5, 0, 1), stage: "final" }]);
    expect(rows.every((x) => x.played === 0)).toBe(true);
  });
});

describe("scores and leaderboards", () => {
  it("counts own goals for the opponent", () => {
    const events = [
      { minute: 3, type: "goal", teamId: "H" }, { minute: 9, type: "own_goal", teamId: "H" }, { minute: 50, type: "penalty_goal", teamId: "A" },
    ] as never;
    expect(scoreFromEvents({ homeTeamId: "H", awayTeamId: "A", events } as never)).toEqual({ home: 1, away: 2 });
  });
  it("tallies goals, assists, cards, clean sheets and MOTM", () => {
    const lb = computeLeaderboards([
      { events: [{ type: "goal", playerId: "p1", assistPlayerId: "p2" }, { type: "goal", playerId: "p1" }, { type: "yellow", playerId: "p3" }], cleanSheetKeepers: ["gk"], motmPlayerId: "p1" },
      { events: [{ type: "penalty_goal", playerId: "p2" }, { type: "red", playerId: "p3" }], cleanSheetKeepers: ["gk"] },
    ]);
    expect(topN(lb.goals)).toEqual([{ id: "p1", value: 2 }, { id: "p2", value: 1 }]);
    expect(lb.assists.get("p2")).toBe(1);
    expect(lb.cleanSheets.get("gk")).toBe(2);
    expect(lb.reds.get("p3")).toBe(1);
    expect(lb.motm.get("p1")).toBe(1);
  });
});

describe("gemini response parsing", async () => {
  const { extractImage, cardPhotoPrompt } = await import("@/lib/ai/gemini");
  it("finds the image in an Interactions response", () => {
    const json = { steps: [{ type: "thinking" }, { type: "model_output", content: [{ type: "text", text: "ok" }, { type: "image", data: "QUJD", mime_type: "image/png" }] }] };
    expect(extractImage(json)).toEqual({ data: "QUJD", mimeType: "image/png" });
  });
  it("also accepts the older generateContent shape", () => {
    expect(extractImage({ candidates: [{ content: { parts: [{ inlineData: { data: "WFla", mimeType: "image/jpeg" } }] } }] })).toEqual({ data: "WFla", mimeType: "image/jpeg" });
  });
  it("returns null when the model only answered with text", () => {
    expect(extractImage({ steps: [{ type: "model_output", content: [{ type: "text", text: "I can't do that" }] }] })).toBeNull();
  });
  it("asks to keep the face and forbids logos", () => {
    const p = cardPhotoPrompt({ kitColor: "#3d8bff", kitColorName: "royal blue", trim: "black", goalkeeper: false });
    expect(p).toMatch(/Do not change the face/);
    expect(p).toMatch(/NO brand logos/);
    expect(p).toMatch(/royal blue/);
  });
});

describe("gemini request", async () => {
  const { editImage } = await import("@/lib/ai/gemini");
  it("asks for JPEG output (the only format the API accepts) and decodes the image", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    let sent: Record<string, unknown> = {};
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async (_url: unknown, init?: { body?: string }) => {
      sent = JSON.parse(init!.body!);
      return new Response(JSON.stringify({ steps: [{ type: "model_output", content: [{ type: "image", data: Buffer.from("jpg").toString("base64"), mime_type: "image/jpeg" }] }] }), { status: 200 });
    }) as typeof fetch;
    try {
      const out = await editImage({ prompt: "p", image: Buffer.from("x"), mimeType: "image/jpeg" });
      expect((sent.response_format as { mime_type: string }).mime_type).toBe("image/jpeg");
      expect(out.buffer.toString()).toBe("jpg");
    } finally {
      globalThis.fetch = realFetch;
      delete process.env.GEMINI_API_KEY;
    }
  });
});

describe("fixture building blocks", async () => {
  const { scheduleRoundRobin, splitIntoGroups, pickQualifiers, matchLabel, computeStandings } = await import("@/lib/league");
  it("schedules a group: games per night, nights apart, IST kick-offs", () => {
    const { fixtures, nextDayOffset } = scheduleRoundRobin(["A", "B", "C", "D"], 1, { startDate: "2026-12-05", kickoffTimes: ["19:00", "20:30"], daysBetween: 2 });
    expect(fixtures).toHaveLength(6);
    expect(fixtures[0].kickoffAt.toISOString()).toBe("2026-12-05T13:30:00.000Z"); // 19:00 IST
    expect(fixtures[1].kickoffAt.toISOString()).toBe("2026-12-05T15:00:00.000Z"); // 20:30 IST, same night
    expect(fixtures[2].kickoffAt.toISOString().slice(0, 10)).toBe("2026-12-07"); // matchday 2, two days later
    expect(nextDayOffset).toBe(6);
  });
  it("double round doubles the games", () => {
    expect(scheduleRoundRobin(["A", "B", "C"], 2, { startDate: "2026-12-05", kickoffTimes: ["19:00"], daysBetween: 1 }).fixtures).toHaveLength(6);
  });
  it("deals teams into balanced groups", () => {
    expect(splitIntoGroups([1, 2, 3, 4, 5, 6, 7], 2)).toEqual([[1, 3, 5, 7], [2, 4, 6]]);
  });
  it("orders qualifiers A1, B1, A2, B2", () => {
    const r = (h: string, a: string, hs: number, as: number) => ({ homeTeamId: h, awayTeamId: a, homeScore: hs, awayScore: as, kickoffAt: "2026-01-01", stage: "group" });
    const A = computeStandings(["a1", "a2", "a3"], [r("a1", "a2", 2, 0), r("a2", "a3", 1, 0), r("a1", "a3", 1, 0)]);
    const B = computeStandings(["b1", "b2"], [r("b2", "b1", 0, 3)]);
    expect(pickQualifiers([A, B], 2)).toEqual(["a1", "b1", "a2", "b2"]);
  });
  it("labels matches", () => {
    expect(matchLabel({ stage: "group", matchday: 2 }, "Group A")).toBe("Group A · Matchday 2");
    expect(matchLabel({ stage: "semi", matchday: 1 })).toBe("Semi-final");
    expect(matchLabel({ stage: "final", matchday: 1, round: "Grand final" })).toBe("Grand final");
  });
});

describe("scheduleGroups", async () => {
  const { scheduleGroups } = await import("@/lib/league");
  it("interleaves groups by matchday and never double-books a team on one night", () => {
    const fx = scheduleGroups([{ id: "A", teams: ["a1", "a2", "a3", "a4"] }, { id: "B", teams: ["b1", "b2", "b3", "b4"] }], 1, { startDate: "2026-12-05", kickoffTimes: ["18:00", "19:30", "21:00", "22:30"], daysBetween: 1 });
    expect(fx).toHaveLength(12);
    expect(fx.filter((f) => f.matchday === 1).map((f) => f.groupId)).toEqual(["A", "A", "B", "B"]);
    const byNight = new Map<string, string[]>();
    for (const f of fx) {
      const night = f.kickoffAt.toISOString().slice(0, 10);
      byNight.set(night, [...(byNight.get(night) ?? []), String(f.home), String(f.away)]);
    }
    for (const teams of byNight.values()) expect(new Set(teams).size).toBe(teams.length);
  });
});

describe("seasonStats", async () => {
  const { seasonStats } = await import("@/lib/league");
  it("totals every player and team, results only from finished matches", () => {
    const s = seasonStats([
      { homeTeamId: "H", awayTeamId: "A", homeScore: 2, awayScore: 0, status: "ft", cleanSheetKeepers: ["gk"], motmPlayerId: "p1",
        events: [{ type: "goal", teamId: "H", playerId: "p1", assistPlayerId: "p2" }, { type: "penalty_goal", teamId: "H", playerId: "p1" }, { type: "yellow", teamId: "A", playerId: "x" }] },
      { homeTeamId: "A", awayTeamId: "H", homeScore: 1, awayScore: 1, status: "live",
        events: [{ type: "own_goal", teamId: "H", playerId: "p2" }, { type: "goal", teamId: "H", playerId: "p1" }] },
      { homeTeamId: "A", awayTeamId: "H", homeScore: 0, awayScore: 0, status: "scheduled", events: [{ type: "goal", teamId: "H", playerId: "p9" }] },
    ]);
    const p1 = s.players.find((p) => p.playerId === "p1")!;
    expect(p1).toMatchObject({ goals: 3, penalties: 1, motm: 1 });
    expect(s.players.find((p) => p.playerId === "p2")).toMatchObject({ assists: 1, ownGoals: 1 });
    expect(s.players.find((p) => p.playerId === "gk")!.cleanSheets).toBe(1);
    expect(s.players.find((p) => p.playerId === "p9")).toBeUndefined(); // scheduled match ignored
    expect(s.teams.find((t) => t.teamId === "H")).toMatchObject({ played: 1, won: 1, gf: 2, ga: 0, cleanSheets: 1 });
    expect(s.teams.find((t) => t.teamId === "A")).toMatchObject({ played: 1, lost: 1, yellows: 1 });
  });
});
