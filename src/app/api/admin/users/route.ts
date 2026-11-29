import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/mongodb";
import { HttpError, requireRole, withAuth } from "@/lib/auth";
import User from "@/models/User";
import { Team, audit } from "@/models/League";
import { adminAccountSchema, ownerSchema } from "@/lib/validation/admin";

export const runtime = "nodejs";

export const GET = withAuth(async () => {
  const me = await requireRole("admin");
  await connectDB();
  const users = await User.find({ role: { $in: ["admin", "owner"] } }).sort({ role: 1, name: 1 }).lean();
  return NextResponse.json({
    me: me.sub,
    users: users.map((u) => ({
      _id: String(u._id), name: u.name, email: u.email, phone: u.phone ?? null, role: u.role,
      teamId: u.teamId ? String(u.teamId) : null, disabled: !!u.disabled,
    })),
  });
});

/** Creates an admin account, or a team-owner account linked to its team. */
export const POST = withAuth(async (req: NextRequest) => {
  const actor = await requireRole("admin");
  const body = await req.json().catch(() => ({}));

  if (body?.role === "admin") {
    const a = adminAccountSchema.safeParse(body);
    if (!a.success) throw new HttpError(400, "Check the account details", { fieldErrors: a.error.flatten().fieldErrors });
    await connectDB();
    const { password, role: _role, ...fields } = a.data;
    if (await User.exists({ email: fields.email })) throw new HttpError(409, "An account with this email already exists");
    const user = await User.create({ ...fields, role: "admin", passwordHash: await bcrypt.hash(password, 10) });
    await audit(actor, "admin_created", user.email);
    return NextResponse.json({ user: { _id: String(user._id) } }, { status: 201 });
  }

  const parsed = ownerSchema.safeParse(body);
  if (!parsed.success) throw new HttpError(400, "Check the account details", { fieldErrors: parsed.error.flatten().fieldErrors });
  await connectDB();
  const { password, teamId, ...rest } = parsed.data;
  if (await User.exists({ email: rest.email })) throw new HttpError(409, "An account with this email already exists");
  const team = await Team.findById(teamId);
  if (!team) throw new HttpError(404, "Team not found");
  if (team.ownerUserId) await User.updateOne({ _id: team.ownerUserId }, { $unset: { teamId: 1 } });

  const user = await User.create({ ...rest, role: "owner", teamId: team._id, passwordHash: await bcrypt.hash(password, 10) });
  team.ownerUserId = user._id as typeof team.ownerUserId;
  await team.save();
  await audit(actor, "owner_created", `${user.name} → ${team.name}`);
  return NextResponse.json({ user: { _id: String(user._id) } }, { status: 201 });
});
