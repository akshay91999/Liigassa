import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { connectDB } from "@/lib/mongodb";
import { HttpError, requireRole, withAuth } from "@/lib/auth";
import User from "@/models/User";
import { audit } from "@/models/League";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };

const patchSchema = z.object({
  disabled: z.boolean().optional(),
  password: z.string().min(8).max(72).optional(),
});

/** Disable/enable an account or reset its password. */
export const PATCH = withAuth(async (req: NextRequest, { params }: Ctx) => {
  const actor = await requireRole("admin");
  const { id } = await params;
  if (id === actor.sub) throw new HttpError(400, "You can't change your own account here");
  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) throw new HttpError(400, "Password must be at least 8 characters");
  await connectDB();
  if (parsed.data.disabled) {
    const target = await User.findById(id).select("role disabled").lean();
    if (target?.role === "admin" && !target.disabled) {
      const activeAdmins = await User.countDocuments({ role: "admin", disabled: { $ne: true } });
      if (activeAdmins <= 1) throw new HttpError(409, "You can't disable the last active admin");
    }
  }
  const update: Record<string, unknown> = {};
  if (parsed.data.disabled !== undefined) update.disabled = parsed.data.disabled;
  if (parsed.data.password) update.passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const user = await User.findByIdAndUpdate(id, update);
  if (!user) throw new HttpError(404, "Account not found");
  await audit(actor, parsed.data.password ? "password_reset" : parsed.data.disabled ? "account_disabled" : "account_enabled", user.email);
  return NextResponse.json({ ok: true });
});
