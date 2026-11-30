import { NextRequest, NextResponse } from "next/server";
import { refreshLeaguePages } from "@/lib/revalidate";
import { z } from "zod";
import { connectDB } from "@/lib/mongodb";
import { HttpError, requireRole, withAuth } from "@/lib/auth";
import { Stage, audit } from "@/models/League";
import { Match } from "@/models/Match";
import { scheduleGroups } from "@/lib/league";
import { shuffle } from "@/lib/auction/rules";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };

const schema = z.object({
  groupIds: z.array(z.string()).optional(), // default: every group in the stage
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  kickoffTimes: z.array(z.string().regex(/^\d{2}:\d{2}$/)).min(1).max(8),
  daysBetween: z.number().int().min(1).max(14).default(1),
  venue: z.string().max(80).optional(),
  shuffleOrder: z.boolean().default(true),
  replace: z.boolean().default(false),
});

/** Round-robin fixtures for the chosen groups of a stage, interleaved by matchday. */
export const POST = withAuth(async (req: NextRequest, { params }: Ctx) => {
  const actor = await requireRole("admin");
  const { id } = await params;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) throw new HttpError(400, p.error.issues[0]?.message ?? "Check the schedule settings");
  await connectDB();
  const stage = await Stage.findById(id);
  if (!stage) throw new HttpError(404, "Stage not found");
  if (stage.format !== "groups") throw new HttpError(400, "Knockout matches are added one by one");

  const groups = stage.groups.filter((g) => !p.data.groupIds?.length || p.data.groupIds.includes(String(g._id)));
  if (!groups.length) throw new HttpError(400, "Choose at least one group");
  const tooSmall = groups.find((g) => g.teamIds.length < 2);
  if (tooSmall) throw new HttpError(400, `${tooSmall.name} needs at least two teams`);

  const groupIds = groups.map((g) => g._id);
  const existing = await Match.countDocuments({ stageId: stage._id, groupId: { $in: groupIds } });
  if (existing) {
    if (!p.data.replace) throw new HttpError(409, "These groups already have fixtures. Tick 'replace' to regenerate them.");
    if (await Match.exists({ stageId: stage._id, groupId: { $in: groupIds }, status: { $nin: ["scheduled", "postponed"] } })) {
      throw new HttpError(409, "Some of these matches have started. Edit or add matches individually instead.");
    }
    await Match.deleteMany({ stageId: stage._id, groupId: { $in: groupIds } });
  }

  const fixtures = scheduleGroups(
    groups.map((g) => ({ id: String(g._id), teams: p.data.shuffleOrder ? shuffle(g.teamIds) : [...g.teamIds] })),
    stage.legs,
    { startDate: p.data.startDate, kickoffTimes: p.data.kickoffTimes, daysBetween: p.data.daysBetween }
  );
  await Match.insertMany(
    fixtures.map((f) => ({
      seasonId: stage.seasonId,
      stageId: stage._id,
      groupId: f.groupId,
      stage: "group",
      matchday: f.matchday,
      homeTeamId: f.home,
      awayTeamId: f.away,
      kickoffAt: f.kickoffAt,
      venue: p.data.venue,
    }))
  );
  await audit(actor, "fixtures_generated", stage.name, { groups: groups.map((g) => g.name), matches: fixtures.length });
  refreshLeaguePages();
  return NextResponse.json({ created: fixtures.length }, { status: 201 });
});
