import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE, verifySession, type SessionPayload } from "./session";
import { connectDB } from "./mongodb";
import { describeServerError } from "./server-errors";
import { refreshPublicPages } from "./revalidate";
import User, { type Role } from "@/models/User";

/**
 * The signed-in user, re-checked against the database on every request so a
 * disabled or deleted account loses access immediately (not when its cookie
 * expires). Role and team come from the database, not the cookie.
 */
export const getSession = cache(async (): Promise<SessionPayload | null> => {
  const jar = await cookies();
  const token = await verifySession(jar.get(SESSION_COOKIE)?.value);
  if (!token) return null;
  await connectDB();
  const user = await User.findById(token.sub).select("name role teamId playerId disabled").lean();
  if (!user || user.disabled) return null;
  return {
    sub: String(user._id),
    name: user.name,
    role: user.role,
    teamId: user.teamId ? String(user.teamId) : undefined,
    playerId: user.playerId ? String(user.playerId) : undefined,
  };
});

export class AuthError extends Error {
  constructor(public status: 401 | 403, message: string) {
    super(message);
  }
}

/** Throws AuthError unless the current user has one of the given roles. */
export async function requireRole(...roles: Role[]): Promise<SessionPayload> {
  const s = await getSession();
  if (!s) throw new AuthError(401, "Sign in to continue");
  if (roles.length && !roles.includes(s.role)) throw new AuthError(403, "You don't have access to this");
  return s;
}

/** Wraps a route handler so AuthError becomes a JSON 401/403 and other errors a 500. */
export function withAuth<A extends unknown[]>(handler: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      const res = await handler(...args);
      // Any successful change made by an admin or a player shows on the public site at once.
      const req = args[0];
      if (res.ok && req instanceof Request && req.method !== "GET" && /^\/api\/(admin|me)(\/|$)/.test(new URL(req.url).pathname)) {
        refreshPublicPages();
      }
      return res;
    } catch (e) {
      if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
      if (e instanceof HttpError) return NextResponse.json({ error: e.message, ...e.extra }, { status: e.status });
      console.error(e);
      return NextResponse.json({ error: describeServerError(e) }, { status: 500 });
    }
  };
}

/** Throwable error with an HTTP status, for use inside withAuth handlers. */
export class HttpError extends Error {
  constructor(public status: number, message: string, public extra: Record<string, unknown> = {}) {
    super(message);
  }
}
