import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { HttpError, requireRole, withAuth } from "@/lib/auth";
import { Team, audit } from "@/models/League";
import Player from "@/models/Player";
import User from "@/models/User";
import { slugify, teamSchema } from "@/lib/validation/admin";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };

export const PATCH = withAuth(async (req: NextRequest, { params }: Ctx) => {
  const actor = await requireRole("admin");
  const { id } = await params;
  const parsed = teamSchema.safeParse(await req.json());
  if (!parsed.success) throw new HttpError(400, "Check the team details", { fieldErrors: parsed.error.flatten().fieldErrors });
  await connectDB();
  const team = await Team.findById(id);
  if (!team) throw new HttpError(404, "Team not found");

  // Purse total changes shift the remaining purse by the same delta.
  const spent = team.purseTotal - team.purseRemaining;
  if (parsed.data.purseTotal < spent) throw new HttpError(400, `This team has already spent ₹${spent.toLocaleString("en-IN")}`);

  const prevOwner = team.ownerUserId ? String(team.ownerUserId) : null;
  Object.assign(team, {
    ...parsed.data,
    slug: slugify(parsed.data.name),
    ownerUserId: parsed.data.ownerUserId || undefined,
    purseRemaining: parsed.data.purseTotal - spent,
  });
  await team.save();

  const newOwner = parsed.data.ownerUserId || null;
  if (prevOwner !== newOwner) {
    if (prevOwner) await User.updateOne({ _id: prevOwner }, { $unset: { teamId: 1 } });
    if (newOwner) await User.updateOne({ _id: newOwner }, { $set: { teamId: team._id } });
  }
  await audit(actor, "team_updated", team.name, { purseTotal: team.purseTotal });
  return NextResponse.json({ ok: true });
});

export const DELETE = withAuth(async (_req: NextRequest, { params }: Ctx) => {
  const actor = await requireRole("admin");
  const { id } = await params;
  await connectDB();
  if (await Player.exists({ teamId: id })) throw new HttpError(409, "This team has players. Undo their sales first.");
  const team = await Team.findByIdAndDelete(id);
  if (!team) throw new HttpError(404, "Team not found");
  await User.updateMany({ teamId: id }, { $unset: { teamId: 1 } });
  await audit(actor, "team_deleted", team.name);
  return NextResponse.json({ ok: true });
});
