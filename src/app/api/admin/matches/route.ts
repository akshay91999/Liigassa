import { NextRequest, NextResponse } from "next/server";
import { refreshLeaguePages } from "@/lib/revalidate";
import { z } from "zod";
import { connectDB } from "@/lib/mongodb";
import { HttpError, requireRole, withAuth } from "@/lib/auth";
import { Team, audit, currentSeason } from "@/models/League";
import { MATCH_KINDS, Match } from "@/models/Match";
import { Stage } from "@/models/League";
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
  stage: z.enum(MATCH_KINDS).default("league"),
  stageId: id.optional(),
  groupId: id.optional(),
  round: z.string().trim().max(60).optional(),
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
    refreshLeaguePages();
    return NextResponse.json({ created: docs.length }, { status: 201 });
  }

  const s = single.safeParse(body);
  if (!s.success) throw new HttpError(400, s.error.issues[0]?.message ?? "Check the match details");
  if (s.data.stageId) {
    const st = await Stage.findOne({ _id: s.data.stageId, seasonId: season._id }).lean();
    if (!st) throw new HttpError(404, "Stage not found");
    if (s.data.groupId) {
      const g = st.groups.find((x) => String(x._id) === s.data.groupId);
      if (!g) throw new HttpError(404, "Group not found");
      const inGroup = new Set(g.teamIds.map(String));
      if (st.format === "groups" && (!inGroup.has(s.data.homeTeamId) || !inGroup.has(s.data.awayTeamId))) {
        throw new HttpError(400, `Both teams must be in ${g.name}`);
      }
    }
  } else if (s.data.groupId) {
    throw new HttpError(400, "Choose a stage for the group");
  }
  const m = await Match.create({ ...s.data, round: s.data.round || undefined, kickoffAt: new Date(s.data.kickoffAt), seasonId: season._id });
  await audit(actor, "match_created", String(m._id));
  refreshLeaguePages();
  return NextResponse.json({ match: serializeMatch(m.toObject()) }, { status: 201 });
});

const bulkDelete = z.object({
  /** Also delete matches that have started or finished (their results and stats go too). */
  includePlayed: z.boolean().default(false),
  /** Also remove the stages and their groups. */
  removeStages: z.boolean().default(false),
  /** Must be "DELETE" when includePlayed is true. */
  confirm: z.string().optional(),
});

/** Deletes the current season's fixtures in one go. */
export const DELETE = withAuth(async (req: NextRequest) => {
  const actor = await requireRole("admin");
  const p = bulkDelete.safeParse(await req.json().catch(() => ({})));
  if (!p.success) throw new HttpError(400, "Invalid request");
  if (p.data.includePlayed && p.data.confirm !== "DELETE") throw new HttpError(400, "Type DELETE to also remove played matches");
  await connectDB();
  const season = await currentSeason();

  const filter: Record<string, unknown> = { seasonId: season._id };
  if (!p.data.includePlayed) filter.status = { $in: ["scheduled", "postponed"] };
  const kept = p.data.includePlayed ? 0 : await Match.countDocuments({ seasonId: season._id, status: { $nin: ["scheduled", "postponed"] } });
  // Check before deleting anything, so a refused request changes nothing.
  if (p.data.removeStages && kept) {
    throw new HttpError(409, `Stages can't be removed while ${kept} played match(es) remain. Tick "include played matches" too, or keep the stages.`);
  }
  const r = await Match.deleteMany(filter);
  const stagesRemoved = p.data.removeStages ? (await Stage.deleteMany({ seasonId: season._id })).deletedCount : 0;
  await audit(actor, "fixtures_bulk_deleted", season.name, { matches: r.deletedCount, includePlayed: p.data.includePlayed, stagesRemoved });
  refreshLeaguePages();
  return NextResponse.json({ deleted: r.deletedCount, kept, stagesRemoved });
});
