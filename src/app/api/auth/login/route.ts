import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/session";
import { describeServerError } from "@/lib/server-errors";

export const runtime = "nodejs";

const schema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(72),
});

const HOME: Record<string, string> = { admin: "/admin", owner: "/owner/auction", player: "/me" };

export async function POST(req: NextRequest) {
  try {
    return await login(req);
  } catch (e) {
    console.error("POST /api/auth/login failed:", e);
    return NextResponse.json({ error: describeServerError(e) }, { status: 500 });
  }
}

async function login(req: NextRequest) {
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter your email and password" }, { status: 400 });
  }
  await connectDB();
  const user = await User.findOne({ email: parsed.data.email }).select("+passwordHash");
  const ok = user && !user.disabled && (await bcrypt.compare(parsed.data.password, user.passwordHash));
  if (!ok) {
    return NextResponse.json({ error: "That email and password don't match" }, { status: 401 });
  }

  const token = await signSession({
    sub: String(user._id),
    name: user.name,
    role: user.role,
    teamId: user.teamId ? String(user.teamId) : undefined,
    playerId: user.playerId ? String(user.playerId) : undefined,
  });
  const res = NextResponse.json({ ok: true, role: user.role, home: HOME[user.role] ?? "/" });
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
  return res;
}
