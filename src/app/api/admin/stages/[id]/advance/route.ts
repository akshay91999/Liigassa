import { NextRequest, NextResponse } from "next/server";
import { refreshLeaguePages } from "@/lib/revalidate";
import { z } from "zod";
import { Types } from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { HttpError, requireRole, withAuth } from "@/lib/auth";
import { Stage, audit } from "@/models/League";
import { Match } from "@/models/Match";
import { groupTables, serializeStage } from "@/lib/fixtures";
import { pickQualifiers, splitIntoGroups } from "@/lib/league";
import { serializeMatch } from "@/lib/public/data";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };

const schema = z.object({
  fromStageId: z.string().regex(/^[a-f0-9]{24}$/i),
  topN: z.number().int().min(1).max(16),
  /** A group id to fill, or "spread" to deal qualifiers across all groups of this stage (A1→Group A, B1→Group B…). */
  into: z.string().min(1),
  mode: z.enum(["append", "replace"]).default("replace"),
});

/** Moves the top N teams of each group of an earlier stage into this stage. */
export const POST = withAuth(async (req: NextRequest, { params }: Ctx) => {
  const actor = await requireRole("admin");
  const { id } = await params;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) throw new HttpError(400, p.error.issues[0]?.message ?? "Check the qualification settings");
  await connectDB();
  const [target, source] = await Promise.all([Stage.findById(id), Stage.findById(p.data.fromStageId)]);
  if (!target || !source) throw new HttpError(404, "Stage not found");
  if (String(target._id) === String(source._id)) throw new HttpError(400, "Choose an earlier stage as the source");

  const matches = (await Match.find({ stageId: source._id }).lean()).map(serializeMatch);
  const unfinished = matches.filter((m) => m.status !== "ft" && m.status !== "postponed").length;
  const tables = groupTables(serializeStage(source.toObject()), matches).map((t) => t.rows);
  const qualifiers = pickQualifiers(tables, p.data.topN);
  if (!qualifiers.length) throw new HttpError(409, `${source.name} has no teams in its groups yet`);

  const asIds = (xs: string[]) => xs.map((x) => new Types.ObjectId(x));
  if (p.data.into === "spread") {
    const dealt = splitIntoGroups(qualifiers, target.groups.length);
    target.groups.forEach((g, i) => {
      g.teamIds = p.data.mode === "append" ? [...g.teamIds, ...asIds(dealt[i] ?? [])] : asIds(dealt[i] ?? []);
    });
  } else {
    const g = target.groups.find((x) => String(x._id) === p.data.into);
    if (!g) throw new HttpError(404, "Group not found");
    g.teamIds = p.data.mode === "append" ? [...g.teamIds, ...asIds(qualifiers)] : asIds(qualifiers);
  }
  // A team must not end up twice in this stage.
  const all = target.groups.flatMap((g) => g.teamIds.map(String));
  if (new Set(all).size !== all.length) throw new HttpError(409, "Some qualifiers are already in another group of this stage. Use 'replace' or adjust the groups.");
  await target.save();
  await audit(actor, "teams_advanced", `${source.name} → ${target.name}`, { topN: p.data.topN, qualifiers: qualifiers.length });
  refreshLeaguePages();
  return NextResponse.json({ stage: serializeStage(target.toObject()), qualifiers: qualifiers.length, unfinishedMatches: unfinished });
});
