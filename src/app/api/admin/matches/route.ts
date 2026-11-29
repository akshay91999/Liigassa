import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/mongodb";
import { HttpError, requireRole, withAuth } from "@/lib/auth";
import { Team, audit, currentSeason } from "@/models/League";
import { Match } from "@/models/Match";
import { roundRobin } from "@/lib/league";
import { shuffle } from "@/lib/auction/rules";

/** yyyy-mm-dd plus N days, calendar-safe (no timezone drift). */
function addDays(ymd: string, n: number) {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
import { serializeMatch } from "@/lib/public/data";

export const runtime = "nodejs";

const id = z.string().regex(/^[a-f0-9]{24}$/i);
const single = z.object({
  mode: z.literal("single"),
  homeTeamId: id,
  awayTeamId: id,
  kickoffAt: z.string().datetime({ offset: true }).or(z.string().min(10)),
  venue: z.string().max(80).optional(),
  matchday: z.number().int().min(1).max(99).default(1),
  stage: z.enum(["league", "semi", "final", "other"]).default("league"),
}).refine((m) => m.homeTeamId !== m.awayTeamId, "A team can't play itself");

const generate = z.object({
  mode: z.literal("generate"),
  startDate: z.string().min(10), // yyyy-mm-dd
  kickoffTimes: z.array(z.string().regex(/^\d{2}:\d{2}$/)).min(1).max(6), // matches per evening
  daysBetween: z.number().int().min(1).max(14).default(1),
  doubleRound: z.boolean().default(false),
  venue: z.string().max(80).optional(),
  replace: z.boolean().default(false),
});

export const GET = withAuth(async () => {
  await requireRole("admin");
  await connectDB();
  const season = await currentSeason();
  const ms = await Match.find({ seasonId: season._id }).sort({ kickoffAt: 1 }).lean();
  return NextResponse.json({ matches: ms.map(serializeMatch) });
});

export const POST = withAuth(async (req: NextRequest) => {
  const actor = await requireRole("admin");
  const body = await req.json().catch(() => ({}));
  await connectDB();
  const season = await currentSeason();

  if (body?.mode === "generate") {
    const g = generate.safeParse(body);
    if (!g.success) throw new HttpError(400, "Check the schedule settings");
    const teams = await Team.find({ seasonId: season._id }).select("_id").lean();
    if (teams.length < 2) throw new HttpError(409, "Add at least two teams first");
    if (await Match.exists({ seasonId: season._id, stage: "league" })) {
      if (!g.data.replace) throw new HttpError(409, "League fixtures already exist. Tick 'replace' to regenerate scheduled ones.");
      if (await Match.exists({ seasonId: season._id, stage: "league", status: { $ne: "scheduled" } })) throw new HttpError(409, "Some league matches have started. Edit fixtures individually instead.");
      await Match.deleteMany({ seasonId: season._id, stage: "league" });
    }
    const days = roundRobin(shuffle(teams.map((t) => t._id)), g.data.doubleRound);
    // Each matchday's games are spread across evenings, `kickoffTimes.length` games per evening.
    const docs = [];
    let dayOffset = 0;
    for (let d = 0; d < days.length; d++) {
      const games = days[d];
      for (let i = 0; i < games.length; i++) {
        const slot = i % g.data.kickoffTimes.length;
        if (i > 0 && slot === 0) dayOffset += g.data.daysBetween;
        const ymd = addDays(g.data.startDate, dayOffset);
        const ko = new Date(`${ymd}T${g.data.kickoffTimes[slot]}:00+05:30`); // times are entered in IST
        docs.push({ seasonId: season._id, matchday: d + 1, stage: "league", homeTeamId: games[i][0], awayTeamId: games[i][1], kickoffAt: ko, venue: g.data.venue });
      }
      dayOffset += g.data.daysBetween;
    }
    await Match.insertMany(docs);
    await audit(actor, "fixtures_generated", `${docs.length} matches`, { matchdays: days.length });
    return NextResponse.json({ created: docs.length }, { status: 201 });
  }

  const s = single.safeParse(body);
  if (!s.success) throw new HttpError(400, s.error.issues[0]?.message ?? "Check the match details");
  const m = await Match.create({ ...s.data, kickoffAt: new Date(s.data.kickoffAt), seasonId: season._id });
  await audit(actor, "match_created", String(m._id));
  return NextResponse.json({ match: serializeMatch(m.toObject()) }, { status: 201 });
});
