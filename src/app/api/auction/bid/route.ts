import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { HttpError, requireRole, withAuth } from "@/lib/auth";
import { placeBid } from "@/lib/auction/engine";

export const runtime = "nodejs";

const schema = z.object({ amount: z.number().int().positive() });

/** Only team owners can bid. Viewers and anonymous users get 401/403. */
export const POST = withAuth(async (req: NextRequest) => {
  const owner = await requireRole("owner");
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) throw new HttpError(400, "Enter a valid amount");
  const result = await placeBid(owner, parsed.data.amount);
  return NextResponse.json(result);
});
