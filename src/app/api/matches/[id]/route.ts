import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { Match } from "@/models/Match";
import Player from "@/models/Player";
import { serializeMatch } from "@/lib/public/data";
import { publicPlayer, PUBLIC_PLAYER_FIELDS } from "@/lib/serialize";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public live match feed (polled by the match centre; Pusher pushes `sync` hints). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await connectDB();
  const m = await Match.findById(id).lean();
  if (!m) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const squads = await Player.find({ teamId: { $in: [m.homeTeamId, m.awayTeamId] }, status: "sold" }).select(PUBLIC_PLAYER_FIELDS).lean();
  return NextResponse.json(
    { match: serializeMatch(m), players: squads.map(publicPlayer), serverNow: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } }
  );
}
