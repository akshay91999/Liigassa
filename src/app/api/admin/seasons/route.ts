import { NextRequest, NextResponse } from "next/server";
import { refreshLeaguePages } from "@/lib/revalidate";
import { connectDB } from "@/lib/mongodb";
import { HttpError, requireRole, withAuth } from "@/lib/auth";
import { Season, audit } from "@/models/League";
import { seasonSchema } from "@/lib/validation/season";

export const runtime = "nodejs";

export const GET = withAuth(async () => {
  await requireRole("admin");
  await connectDB();
  const seasons = await Season.find().sort({ number: -1, createdAt: -1 }).lean();
  return NextResponse.json({ seasons: seasons.map((s) => JSON.parse(JSON.stringify(s))) });
});

/** Records a season (a past one with its champion, or the next one to be made current later). */
export const POST = withAuth(async (req: NextRequest) => {
  const actor = await requireRole("admin");
  const p = seasonSchema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) throw new HttpError(400, p.error.issues[0]?.message ?? "Check the season details");
  await connectDB();
  const slug = `season-${p.data.number}`;
  if (await Season.exists({ slug })) throw new HttpError(409, `Season ${p.data.number} already exists`);
  const s = await Season.create({ ...p.data, year: p.data.year ?? undefined, slug, isCurrent: false });
  await audit(actor, "season_created", s.name);
  refreshLeaguePages();
  return NextResponse.json({ season: { _id: String(s._id) } }, { status: 201 });
});
