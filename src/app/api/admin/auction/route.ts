import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { HttpError, requireRole, withAuth } from "@/lib/auth";
import { runCommand, type AdminCommand } from "@/lib/auction/engine";

export const runtime = "nodejs";

const id = z.string().regex(/^[a-f0-9]{24}$/i);
const increment = z.object({ upTo: z.number().positive(), step: z.number().int().positive() });

const command = z.discriminatedUnion("cmd", [
  z.object({
    cmd: z.literal("configure"),
    bidTimerSec: z.number().int().min(5).max(600).optional(),
    antiSnipeSec: z.number().int().min(0).max(120).optional(),
    defaultBasePrice: z.number().int().min(0).optional(),
    increments: z.array(increment).min(1).max(10).optional(),
  }),
  z.object({ cmd: z.literal("build_queue"), order: z.enum(["random", "tier", "position", "registration"]), source: z.enum(["approved", "unsold"]) }),
  z.object({ cmd: z.literal("set_queue"), playerIds: z.array(id).max(1000) }),
  z.object({ cmd: z.literal("start") }),
  z.object({ cmd: z.literal("pause") }),
  z.object({ cmd: z.literal("resume") }),
  z.object({ cmd: z.literal("next"), playerId: id.optional() }),
  z.object({ cmd: z.literal("close"), force: z.boolean().optional() }),
  z.object({ cmd: z.literal("sell"), teamId: id, amount: z.number().int().min(0) }),
  z.object({ cmd: z.literal("unsold") }),
  z.object({ cmd: z.literal("skip") }),
  z.object({ cmd: z.literal("undo_sale") }),
  z.object({ cmd: z.literal("reauction"), basePriceCutPct: z.number().min(0).max(90).optional() }),
  z.object({ cmd: z.literal("adjust_purse"), teamId: id, delta: z.number().int() }),
  z.object({ cmd: z.literal("end") }),
  z.object({ cmd: z.literal("reopen") }),
  z.object({ cmd: z.literal("reset"), confirm: z.string() }),
]);

export const POST = withAuth(async (req: NextRequest) => {
  const actor = await requireRole("admin");
  const parsed = command.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) throw new HttpError(400, "Invalid auction command");
  const result = await runCommand(actor, parsed.data as AdminCommand);
  return NextResponse.json(result);
});
