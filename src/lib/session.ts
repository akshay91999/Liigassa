/**
 * Edge-safe session helpers (used by middleware and server code).
 * Session = HS256 JWT in an httpOnly cookie.
 */
import { SignJWT, jwtVerify } from "jose";
import type { Role } from "@/models/User";

export const SESSION_COOKIE = "lg_session";
const MAX_AGE_SEC = 60 * 60 * 24 * 14; // 14 days

export interface SessionPayload {
  sub: string; // user id
  name: string;
  role: Role;
  teamId?: string;
  playerId?: string;
}

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set (32+ characters)");
  return new TextEncoder().encode(s);
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SEC}s`)
    .sign(secret());
}

export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: MAX_AGE_SEC,
};
