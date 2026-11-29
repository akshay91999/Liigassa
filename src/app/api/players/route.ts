import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Player, { PUBLIC_STATUSES } from "@/models/Player";
import { normalizePosition } from "@/lib/validation/player";

export const dynamic = "force-dynamic";

/** Public player list: approved players only, no contact details. */
export async function GET() {
  try {
    await connectDB();
    const players = await Player.find({ status: { $in: PUBLIC_STATUSES } })
      .select("regNo fullname dob position place foot image cutout photoTransform status basePrice soldPrice teamId createdAt")
      .sort({ createdAt: -1 })
      .lean();

    const serialized = players.map((p) => ({
      _id: String(p._id),
      regNo: p.regNo ?? null,
      fullname: p.fullname,
      dob: p.dob,
      position: normalizePosition(p.position),
      place: p.place,
      foot: p.foot ?? null,
      image: p.cutout || p.image,
      photoTransform: p.photoTransform ?? null,
      status: p.status,
      basePrice: p.basePrice ?? null,
      soldPrice: p.soldPrice ?? null,
      teamId: p.teamId ? String(p.teamId) : null,
    }));
    return NextResponse.json({ players: serialized }, { status: 200 });
  } catch (error) {
    console.error("GET /api/players error", error);
    return NextResponse.json({ error: "Failed to load players" }, { status: 500 });
  }
}
