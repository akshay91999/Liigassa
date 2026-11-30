import { NextRequest, NextResponse } from "next/server";
import { refreshLeaguePages } from "@/lib/revalidate";
import { z } from "zod";
import { Types } from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { HttpError, requireRole, withAuth } from "@/lib/auth";
import { Stage, Team, audit } from "@/models/League";
import { Match } from "@/models/Match";
import { serializeStage } from "@/lib/fixtures";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };
const oid = z.string().regex(/^[a-f0-9]{24}$/i);

const patchSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  legs: z.union([z.literal(1), z.literal(2)]).optional(),
  order: z.number().int().min(1).max(99).optional(),
  qualifyPerGroup: z.number().int().min(0).max(16).nullable().optional(),
  groups: z.array(z.object({ _id: oid.optional(), name: z.string().trim().min(1).max(40), teamIds: z.array(oid).max(64) })).max(16).optional(),
});

/** Rename, change legs/order, or replace the groups (names + teams) of a stage. */
export const PATCH = withAuth(async (req: NextRequest, { params }: Ctx) => {
  const actor = await requireRole("admin");
  const { id } = await params;
  const p = patchSchema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) throw new HttpError(400, p.error.issues[0]?.message ?? "Check the stage details");
  await connectDB();
  const stage = await Stage.findById(id);
  if (!stage) throw new HttpError(404, "Stage not found");

  if (p.data.groups) {
    const all = p.data.groups.flatMap((g) => g.teamIds);
    if (new Set(all).size !== all.length) throw new HttpError(400, "A team can only be in one group per stage");
    const valid = await Team.countDocuments({ _id: { $in: all }, seasonId: stage.seasonId });
    if (valid !== all.length) throw new HttpError(400, "Some teams aren't in this season");
    // Groups that already have matches can't be deleted (their fixtures would be orphaned).
    const kept = new Set(p.data.groups.map((g) => g._id).filter(Boolean));
    for (const g of stage.groups) {
      if (!kept.has(String(g._id)) && (await Match.exists({ stageId: stage._id, groupId: g._id }))) {
        throw new HttpError(409, `${g.name} has fixtures. Delete its matches first.`);
      }
    }
    stage.groups = p.data.groups.map((g) => ({
      _id: g._id ? new Types.ObjectId(g._id) : new Types.ObjectId(),
      name: g.name,
      teamIds: g.teamIds.map((t) => new Types.ObjectId(t)),
    })) as typeof stage.groups;
  }
  if (p.data.name) stage.name = p.data.name;
  if (p.data.legs) stage.legs = p.data.legs;
  if (p.data.order) stage.order = p.data.order;
  if (p.data.qualifyPerGroup !== undefined) stage.qualifyPerGroup = p.data.qualifyPerGroup ?? undefined;
  await stage.save();
  await audit(actor, "stage_updated", stage.name);
  refreshLeaguePages();
  return NextResponse.json({ stage: serializeStage(stage.toObject()) });
});

/** Deletes a stage and its not-yet-played matches. Refused once any of its matches has started. */
export const DELETE = withAuth(async (_req: NextRequest, { params }: Ctx) => {
  const actor = await requireRole("admin");
  const { id } = await params;
  await connectDB();
  const stage = await Stage.findById(id);
  if (!stage) throw new HttpError(404, "Stage not found");
  if (await Match.exists({ stageId: stage._id, status: { $nin: ["scheduled", "postponed"] } })) {
    throw new HttpError(409, "This stage has matches that have started or finished. It can't be deleted.");
  }
  const r = await Match.deleteMany({ stageId: stage._id });
  await stage.deleteOne();
  await audit(actor, "stage_deleted", stage.name, { matchesDeleted: r.deletedCount });
  refreshLeaguePages();
  return NextResponse.json({ ok: true, matchesDeleted: r.deletedCount });
});
