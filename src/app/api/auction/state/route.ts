import { NextResponse } from "next/server";
import { getSnapshot } from "@/lib/auction/engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public, read-only auction snapshot. Anyone with the link can watch. */
export async function GET() {
  try {
    const snap = await getSnapshot();
    return NextResponse.json(snap, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("GET /api/auction/state", e);
    return NextResponse.json({ error: "Couldn't load the auction" }, { status: 500 });
  }
}
