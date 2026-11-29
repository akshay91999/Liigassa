import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { HttpError, requireRole, withAuth } from "@/lib/auth";
import { Team, audit, currentSeason } from "@/models/League";
import Player from "@/models/Player";
import User from "@/models/User";
import { slugify, teamSchema } from "@/lib/validation/admin";

export const runtime = "nodejs";

export const GET = withAuth(async () => {
  await requireRole("admin");
  await connectDB();
  const season = await currentSeason();
  const [teams, owners, squads] = await Promise.all([
    Team.find({ seasonId: season._id }).sort({ name: 1 }).lean(),
    User.find({ role: "owner" }).select("name email teamId").lean(),
    Player.aggregate<{ _id: unknown; n: number }>([{ $match: { status: "sold" } }, { $group: { _id: "$teamId", n: { $sum: 1 } } }]),
  ]);
  return NextResponse.json({
    teams: teams.map((t) => ({
      ...t,
      _id: String(t._id),
      seasonId: String(t.seasonId),
      ownerUserId: t.ownerUserId ? String(t.ownerUserId) : null,
      squadCount: squads.find((s) => String(s._id) === String(t._id))?.n ?? 0,
    })),
    owners: owners.map((o) => ({ _id: String(o._id), name: o.name, email: o.email, teamId: o.teamId ? String(o.teamId) : null })),
  });
});

export const POST = withAuth(async (req: NextRequest) => {
  const actor = await requireRole("admin");
  const parsed = teamSchema.safeParse(await req.json());
  if (!parsed.success) throw new HttpError(400, "Check the team details", { fieldErrors: parsed.error.flatten().fieldErrors });
  await connectDB();
  const season = await currentSeason();
  const slug = slugify(parsed.data.name);
  if (await Team.exists({ seasonId: season._id, slug })) throw new HttpError(409, "A team with this name already exists");
  const team = await Team.create({
    ...parsed.data,
    ownerUserId: parsed.data.ownerUserId || undefined,
    slug,
    seasonId: season._id,
    purseRemaining: parsed.data.purseTotal,
  });
  await audit(actor, "team_created", team.name);
  return NextResponse.json({ team: { _id: String(team._id) } }, { status: 201 });
});
