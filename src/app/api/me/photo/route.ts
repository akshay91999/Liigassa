import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { HttpError, requireRole, withAuth } from "@/lib/auth";
import Player from "@/models/Player";
import { uploadBuffer } from "@/lib/cloudinary";
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from "@/lib/validation/player";

export const runtime = "nodejs";

/** Player replaces their own photo while pending or after a rejection (goes back to pending). */
export const POST = withAuth(async (req: NextRequest) => {
  const s = await requireRole("player");
  await connectDB();
  const player = await Player.findOne({ _id: s.playerId, userId: s.sub });
  if (!player) throw new HttpError(404, "Registration not found");
  if (!["pending", "rejected"].includes(player.status)) throw new HttpError(409, "Your registration is approved. Ask the organisers to change your photo.");

  const form = await req.formData();
  const image = form.get("image") as File | null;
  const cutout = form.get("cutout") as File | null;
  for (const f of [image, cutout]) {
    if (!f || f.size === 0) throw new HttpError(400, "Add a photo");
    if (!IMAGE_TYPES.includes(f.type) || f.size > MAX_IMAGE_BYTES) throw new HttpError(400, "Use a JPG, PNG or WebP photo up to 5 MB");
  }
  const [orig, cut] = await Promise.all([
    uploadBuffer(Buffer.from(await image!.arrayBuffer()), { folder: "liigassa/players/original" }),
    uploadBuffer(Buffer.from(await cutout!.arrayBuffer()), { folder: "liigassa/players/cutout", format: "png" }),
  ]);
  player.image = orig.secure_url;
  player.cutout = cut.secure_url;
  player.photoTransform = { scale: 1, x: 0, y: 0, rotate: 0 };
  if (player.status === "rejected") {
    player.status = "pending";
    player.rejectionReason = undefined;
  }
  await player.save();
  return NextResponse.json({ image: player.cutout, status: player.status });
});
