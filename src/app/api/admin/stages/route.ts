import { NextRequest, NextResponse } from "next/server";
import { refreshLeaguePages } from "@/lib/revalidate";
import { z } from "zod";
import { connectDB } from "@/lib/mongodb";
import { HttpError, requireRole, withAuth } from "@/lib/auth";
import { Stage, audit, currentSeason } from "@/models/League";
import { Match } from "@/models/Match";
import { getStages, groupTables, serializeStage } from "@/lib/fixtures";
import { serializeMatch } from "@/lib/public/data";

export const runtime = "nodejs";

const createSchema = z.object({
  name: z.string().trim().min(2).max(60),
  format: z.enum(["groups", "knockout"]),
  legs: z.union([z.literal(1), z.literal(2)]).default(1),
  groupCount: z.number().int().min(0).max(16).default(0),
  qualifyPerGroup: z.number().int().min(0).max(16).optional(),
});

const LETTERS = "ABCDEFGHIJKLMNOP";

/** Stages for the current season, with per-group tables (used by the fixtures console). */
export const GET = withAuth(async () => {
  await requireRole("admin");
  await connectDB();
  const season = await currentSeason();
  const [stages, matches] = await Promise.all([
    getStages(String(season._id)),
    Match.find({ seasonId: season._id }).sort({ kickoffAt: 1 }).lean(),
  ]);
  const ms = matches.map(serializeMatch);
  return NextResponse.json({
    stages: stages.map((s) => ({ ...s, tables: groupTables(s, ms) })),
    matches: ms,
  });
});

export const POST = withAuth(async (req: NextRequest) => {
  const actor = await requireRole("admin");
  const p = createSchema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) throw new HttpError(400, p.error.issues[0]?.message ?? "Check the stage details");
  await connectDB();
  const season = await currentSeason();
  const last = await Stage.findOne({ seasonId: season._id }).sort({ order: -1 }).select("order").lean();
  const count = p.data.format === "knockout" ? 1 : Math.max(1, p.data.groupCount);
  const stage = await Stage.create({
    seasonId: season._id,
    name: p.data.name,
    format: p.data.format,
    legs: p.data.legs,
    qualifyPerGroup: p.data.qualifyPerGroup,
    order: (last?.order ?? 0) + 1,
    // A knockout stage keeps one "Qualified teams" list that limits who can be picked for its matches.
    groups: Array.from({ length: count }, (_, i) => ({ name: p.data.format === "knockout" ? "Qualified teams" : `Group ${LETTERS[i]}`, teamIds: [] })),
  });
  await audit(actor, "stage_created", stage.name);
  refreshLeaguePages();
  return NextResponse.json({ stage: serializeStage(stage.toObject()) }, { status: 201 });
});
