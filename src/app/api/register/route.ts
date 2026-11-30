import { refreshPublicPages } from "@/lib/revalidate";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/mongodb";
import Player from "@/models/Player";
import User from "@/models/User";
import { nextSequence } from "@/models/Counter";
import { currentSeason } from "@/models/League";
import type { PhotoTransform } from "@/lib/constants";
import { uploadBuffer, cutoutUrlFor } from "@/lib/cloudinary";
import {
  playerRegistrationSchema,
  IMAGE_TYPES,
  MAX_IMAGE_BYTES,
} from "@/lib/validation/player";

export const runtime = "nodejs";

function fileError(file: File | null, label: string, required: boolean): string | null {
  if (!file || file.size === 0) return required ? `${label} is required` : null;
  if (!IMAGE_TYPES.includes(file.type)) return `${label} must be a JPG, PNG or WebP image`;
  if (file.size > MAX_IMAGE_BYTES) return `${label} must be 5 MB or smaller`;
  return null;
}

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const raw = Object.fromEntries(
      ["fullname", "dob", "email", "phone", "position", "place", "foot", "prevTeam", "password"].map(
        (k) => [k, form.get(k) ? String(form.get(k)) : undefined]
      )
    );

    const parsed = playerRegistrationSchema.safeParse(raw);
    if (!parsed.success) {
      refreshPublicPages(); // registration counts on the home page
    return NextResponse.json(
        { error: "Check the highlighted fields", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }
    const data = parsed.data;

    const image = form.get("image") as File | null;
    const cutout = form.get("cutout") as File | null;
    const imgErr = fileError(image, "Photo", true) ?? fileError(cutout, "Cut-out", false);
    if (imgErr) return NextResponse.json({ error: imgErr }, { status: 400 });

    let photoTransform: PhotoTransform | undefined;
    try {
      const t = form.get("photoTransform");
      photoTransform = t ? JSON.parse(String(t)) : undefined;
    } catch {
      photoTransform = undefined;
    }

    await connectDB();
    const season = await currentSeason();
    if (!season.registrationOpen) {
      return NextResponse.json({ error: "Registrations are closed for this season" }, { status: 403 });
    }

    const duplicate = await Player.exists({
      $or: [{ email: data.email }, { phone: data.phone }],
    });
    if (duplicate) {
      return NextResponse.json(
        { error: "A player with this email or phone is already registered" },
        { status: 409 }
      );
    }
    if (data.password && (await User.exists({ email: data.email }))) {
      return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
    }

    const original = await uploadBuffer(Buffer.from(await image!.arrayBuffer()), {
      folder: "liigassa/players/original",
    });

    let cutoutUrl: string;
    if (cutout && cutout.size > 0) {
      const up = await uploadBuffer(Buffer.from(await cutout.arrayBuffer()), {
        folder: "liigassa/players/cutout",
        format: "png",
      });
      cutoutUrl = up.secure_url;
    } else {
      cutoutUrl = cutoutUrlFor(original.public_id);
    }

    const seq = await nextSequence("playerRegNo");
    const regNo = `LG-${String(seq).padStart(4, "0")}`;

    const player = await Player.create({
      regNo,
      fullname: data.fullname,
      dob: data.dob,
      email: data.email,
      phone: data.phone,
      position: data.position,
      place: data.place,
      foot: data.foot,
      prevTeam: data.prevTeam || undefined,
      image: original.secure_url,
      cutout: cutoutUrl,
      photoTransform,
      status: "pending",
      seasonId: season._id,
    });

    if (data.password) {
      const user = await User.create({
        name: data.fullname,
        email: data.email,
        phone: data.phone,
        passwordHash: await bcrypt.hash(data.password, 10),
        role: "player",
        playerId: player._id,
      });
      player.userId = user._id as typeof player.userId;
      await player.save();
    }

    return NextResponse.json(
      {
        message: "Registration received. You'll be notified once the organisers approve it.",
        playerId: String(player._id),
        regNo,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    console.error("Register POST error:", error);
    return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500 });
  }
}
