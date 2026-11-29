import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { HttpError, requireRole, withAuth } from "@/lib/auth";
import Player from "@/models/Player";
import { audit } from "@/models/League";
import { uploadBuffer } from "@/lib/cloudinary";
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from "@/lib/validation/player";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };

/**
 * Card Studio photo actions (multipart form):
 *  - cutout [+ image]          replace the card cut-out (and optionally the original upload)
 *  - cutout + source=ai        adopt the reviewed AI photo; the current cut-out is kept as a backup
 *  - revert=1                  go back to the pre-AI cut-out
 */
export const POST = withAuth(async (req: NextRequest, { params }: Ctx) => {
  const actor = await requireRole("admin");
  const { id } = await params;
  const form = await req.formData();

  await connectDB();
  const player = await Player.findById(id);
  if (!player) throw new HttpError(404, "Player not found");

  if (form.get("revert") === "1") {
    if (!player.cutoutBackup) throw new HttpError(409, "There's no original photo to go back to");
    player.cutout = player.cutoutBackup;
    player.cutoutBackup = undefined;
    player.photoTransform = { scale: 1, x: 0, y: 0, rotate: 0 };
    await player.save();
    await audit(actor, "player_photo_reverted", player.regNo ?? player.fullname);
    return NextResponse.json({ image: player.cutout, hasBackup: false });
  }

  const cutout = form.get("cutout") as File | null;
  const original = form.get("image") as File | null;
  for (const f of [cutout, original]) {
    if (f && f.size > 0 && (!IMAGE_TYPES.includes(f.type) || f.size > MAX_IMAGE_BYTES)) throw new HttpError(400, "Images must be JPG, PNG or WebP up to 5 MB");
  }
  if (!cutout || cutout.size === 0) throw new HttpError(400, "Missing cut-out image");
  const fromAi = form.get("source") === "ai";

  if (original && original.size > 0) {
    const up = await uploadBuffer(Buffer.from(await original.arrayBuffer()), { folder: "liigassa/players/original" });
    player.image = up.secure_url;
  }
  const up = await uploadBuffer(Buffer.from(await cutout.arrayBuffer()), { folder: "liigassa/players/cutout", format: "png" });
  if (fromAi) {
    // keep the first real-photo cut-out so the admin can always revert
    if (!player.cutoutBackup && player.cutout) player.cutoutBackup = player.cutout;
    player.aiImage = undefined;
  } else {
    player.cutoutBackup = undefined; // a brand-new real photo replaces everything
  }
  player.cutout = up.secure_url;
  player.photoTransform = { scale: 1, x: 0, y: 0, rotate: 0 };
  await player.save();
  await audit(actor, fromAi ? "player_ai_photo_adopted" : "player_photo_replaced", player.regNo ?? player.fullname);
  return NextResponse.json({ image: player.cutout, hasBackup: !!player.cutoutBackup });
});
