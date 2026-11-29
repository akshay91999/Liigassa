import { NextResponse } from "next/server";
import { requireRole, withAuth } from "@/lib/auth";
import { getAdminPools } from "@/lib/auction/engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withAuth(async () => {
  await requireRole("admin");
  return NextResponse.json(await getAdminPools());
});
