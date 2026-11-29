import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/mongodb";
import { HttpError, requireRole, withAuth } from "@/lib/auth";
import Player from "@/models/Player";
import { Team, audit } from "@/models/League";
import { uploadBuffer } from "@/lib/cloudinary";
import { GeminiError, cardPhotoPrompt, editImage, geminiConfigured, GEMINI_IMAGE_MODEL } from "@/lib/ai/gemini";
import { themeFor } from "@/lib/positions";

export const runtime = "nodejs";
export const maxDuration = 120; // image generation can take a while

type Ctx = { params: Promise<{ id: string }> };
const MAX_PER_PLAYER = Number(process.env.AI_PHOTO_MAX_PER_PLAYER || 5);
const MAX_SOURCE_BYTES = 10 * 1024 * 1024;

const COLOR_NAMES: Record<string, string> = {
  GK: "golden yellow", DEF: "crimson red", MID: "royal blue", FWD: "emerald green",
};

const body = z.object({ kit: z.enum(["league", "team"]) });

export const GET = withAuth(async () => {
  await requireRole("admin");
  return NextResponse.json({ configured: geminiConfigured(), model: GEMINI_IMAGE_MODEL, maxPerPlayer: MAX_PER_PLAYER });
});

/** Generates an AI card photo (same face, standing pose, plain kit). Saved for review, not applied. */
export const POST = withAuth(async (req: NextRequest, { params }: Ctx) => {
  const actor = await requireRole("admin");
  const { id } = await params;
  const parsed = body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) throw new HttpError(400, "Choose league kit or team kit");
  if (!geminiConfigured()) throw new HttpError(503, "AI photos aren't set up. Add GEMINI_API_KEY to the server environment.");

  await connectDB();
  const player = await Player.findById(id);
  if (!player) throw new HttpError(404, "Player not found");
  if (!["approved", "in_pool", "sold", "unsold"].includes(player.status)) throw new HttpError(409, "Approve the player before generating an AI photo");
  if ((player.aiGenerations ?? 0) >= MAX_PER_PLAYER) throw new HttpError(429, `This player has used all ${MAX_PER_PLAYER} AI generations`);

  const t = themeFor(player.position);
  let prompt: string;
  if (parsed.data.kit === "team") {
    if (player.status !== "sold" || !player.teamId) throw new HttpError(409, "Team kit is available once the player is sold");
    const team = await Team.findById(player.teamId).select("name primaryColor").lean();
    if (!team) throw new HttpError(404, "Team not found");
    prompt = cardPhotoPrompt({ kitColor: team.primaryColor, kitColorName: "in the team's main colour", trim: "white", goalkeeper: t.code === "GK", teamName: team.name });
  } else {
    prompt = cardPhotoPrompt({ kitColor: t.accent, kitColorName: COLOR_NAMES[t.code], trim: "black", goalkeeper: t.code === "GK" });
  }

  // Always start from the player's ORIGINAL upload (best facial detail).
  const src = await fetch(player.image);
  if (!src.ok) throw new HttpError(502, "Couldn't read the player's original photo");
  const bytes = Buffer.from(await src.arrayBuffer());
  if (bytes.length > MAX_SOURCE_BYTES) throw new HttpError(413, "The original photo is too large for AI editing");
  const mimeType = src.headers.get("content-type")?.split(";")[0] || "image/jpeg";

  // Reserve a slot before the paid call (stops double-clicks exceeding the cap),
  // and give it back if the AI service rejects the request — rejected requests produce no image.
  const reserved = await Player.updateOne(
    { _id: player._id, $or: [{ aiGenerations: { $lt: MAX_PER_PLAYER } }, { aiGenerations: { $exists: false } }] },
    { $inc: { aiGenerations: 1 } }
  );
  if (!reserved.modifiedCount) throw new HttpError(429, `This player has used all ${MAX_PER_PLAYER} AI generations`);
  let out;
  try {
    out = await editImage({ prompt, image: bytes, mimeType, aspectRatio: "4:5" });
  } catch (e) {
    await Player.updateOne({ _id: player._id, aiGenerations: { $gt: 0 } }, { $inc: { aiGenerations: -1 } });
    if (e instanceof GeminiError) throw new HttpError(502, e.message);
    throw e;
  }
  const up = await uploadBuffer(out.buffer, { folder: "liigassa/players/ai" });
  await Player.updateOne({ _id: player._id }, { $set: { aiImage: up.secure_url, aiKit: parsed.data.kit } });
  await audit(actor, "player_ai_photo_generated", player.regNo ?? player.fullname, { kit: parsed.data.kit, model: GEMINI_IMAGE_MODEL });

  return NextResponse.json({ aiImage: up.secure_url, aiGenerations: (player.aiGenerations ?? 0) + 1, maxPerPlayer: MAX_PER_PLAYER });
});

/** Discards the pending AI photo. */
export const DELETE = withAuth(async (_req: NextRequest, { params }: Ctx) => {
  await requireRole("admin");
  const { id } = await params;
  await connectDB();
  await Player.updateOne({ _id: id }, { $unset: { aiImage: 1 } });
  return NextResponse.json({ ok: true });
});
