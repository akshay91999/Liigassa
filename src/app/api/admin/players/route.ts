import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { HttpError, requireRole, withAuth } from "@/lib/auth";
import Player from "@/models/Player";
import { audit } from "@/models/League";
import { playerAdminUpdateSchema } from "@/lib/validation/admin";
import { adminPlayer } from "@/lib/serialize";
import { approvalEmail, rejectionEmail, sendEmail } from "@/lib/email";
import { sendPush } from "@/lib/push";

export const runtime = "nodejs";

export const GET = withAuth(async (req: NextRequest) => {
  await requireRole("admin");
  await connectDB();
  const sp = req.nextUrl.searchParams;
  const q: Record<string, unknown> = {};
  if (sp.get("status")) q.status = sp.get("status");
  if (sp.get("position")) q.position = sp.get("position");
  const search = sp.get("q")?.trim();
  if (search) {
    const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    q.$or = [{ fullname: rx }, { regNo: rx }, { phone: rx }, { place: rx }, { email: rx }];
  }
  const players = await Player.find(q).sort({ createdAt: -1 }).limit(1000).lean();
  return NextResponse.json({ players: players.map(adminPlayer) });
});

/** Bulk approve / reject / reset, or update base price, tier and details. */
export const PATCH = withAuth(async (req: NextRequest) => {
  const actor = await requireRole("admin");
  const parsed = playerAdminUpdateSchema.safeParse(await req.json());
  if (!parsed.success) throw new HttpError(400, "Invalid update", { fieldErrors: parsed.error.flatten().fieldErrors });
  const { action, ids, rejectionReason, basePrice, tier, fields } = parsed.data;
  if (!ids.every((id) => Types.ObjectId.isValid(id))) throw new HttpError(400, "Invalid player id");
  await connectDB();

  // Never touch players who are already part of a live/finished auction outcome.
  const locked = await Player.countDocuments({ _id: { $in: ids }, status: { $in: ["sold"] } });
  if (locked && action !== "update") throw new HttpError(409, "Sold players can't change status. Undo the sale in the auction console first.");

  const set: Record<string, unknown> = {};
  const unset: Record<string, 1> = {};
  if (action === "approve") {
    Object.assign(set, { status: "approved", approvedBy: actor.sub, approvedAt: new Date() });
    unset.rejectionReason = 1;
  } else if (action === "reject") {
    Object.assign(set, { status: "rejected", rejectionReason: rejectionReason || undefined });
  } else if (action === "reset") {
    set.status = "pending";
    unset.rejectionReason = 1;
  }
  if (basePrice !== undefined) set.basePrice = basePrice;
  if (tier !== undefined) set.tier = tier;
  if (fields) Object.assign(set, fields);

  const before = action === "approve" || action === "reject"
    ? await Player.find({ _id: { $in: ids } }).select("fullname email regNo status userId").lean()
    : [];

  await Player.updateMany({ _id: { $in: ids } }, { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}) });
  await audit(actor, `players_${action}`, `${ids.length} player(s)`, { ids, basePrice, tier, rejectionReason });

  // Notify players whose status actually changed.
  for (const p of before) {
    if (action === "approve" && p.status !== "approved") {
      await sendEmail(p.email, "You're in the Liigassa auction pool", approvalEmail(p.fullname, p.regNo));
      if (p.userId) await sendPush({ userIds: [String(p.userId)] }, { title: "You're approved!", body: "Your auction card is ready.", url: "/me" });
    }
    if (action === "reject" && p.status !== "rejected") await sendEmail(p.email, "About your Liigassa registration", rejectionEmail(p.fullname, rejectionReason));
  }

  return NextResponse.json({ ok: true, updated: ids.length });
});
