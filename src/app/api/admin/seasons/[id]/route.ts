import { NextRequest, NextResponse } from "next/server";
import { refreshLeaguePages } from "@/lib/revalidate";
import { connectDB } from "@/lib/mongodb";
import { HttpError, requireRole, withAuth } from "@/lib/auth";
import { Season, audit } from "@/models/League";
import { seasonSchema } from "@/lib/validation/season";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };

/** Edit a season, or `{ makeCurrent: true }` to switch the site to it. */
export const PATCH = withAuth(async (req: NextRequest, { params }: Ctx) => {
  const actor = await requireRole("admin");
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  await connectDB();
  const season = await Season.findById(id);
  if (!season) throw new HttpError(404, "Season not found");

  if (body?.makeCurrent === true) {
    if (season.isCurrent) return NextResponse.json({ ok: true });
    await Season.updateMany({ isCurrent: true }, { $set: { isCurrent: false } });
    season.isCurrent = true;
    await season.save();
    await audit(actor, "season_made_current", season.name);
    refreshLeaguePages();
    return NextResponse.json({ ok: true });
  }

  const p = seasonSchema.safeParse(body);
  if (!p.success) throw new HttpError(400, p.error.issues[0]?.message ?? "Check the season details");
  const slug = `season-${p.data.number}`;
  if (slug !== season.slug && (await Season.exists({ slug }))) throw new HttpError(409, `Season ${p.data.number} already exists`);
  Object.assign(season, { ...p.data, slug, year: p.data.year ?? undefined });
  await season.save();
  await audit(actor, "season_updated", season.name);
  refreshLeaguePages();
  return NextResponse.json({ ok: true });
});

export const DELETE = withAuth(async (_req: NextRequest, { params }: Ctx) => {
  const actor = await requireRole("admin");
  const { id } = await params;
  await connectDB();
  const season = await Season.findById(id);
  if (!season) throw new HttpError(404, "Season not found");
  if (season.isCurrent) throw new HttpError(409, "You can't delete the current season");
  const { Team } = await import("@/models/League");
  if (await Team.exists({ seasonId: season._id })) throw new HttpError(409, "This season has teams. Remove them first.");
  await season.deleteOne();
  await audit(actor, "season_deleted", season.name);
  refreshLeaguePages();
  return NextResponse.json({ ok: true });
});
