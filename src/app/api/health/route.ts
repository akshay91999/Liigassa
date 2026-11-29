import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { describeServerError } from "@/lib/server-errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const has = (k: string) => !!process.env[k]?.trim();

/**
 * Deployment check: which settings are present (yes/no only, never values),
 * whether the database is reachable, and whether an admin account exists.
 */
export async function GET() {
  const secret = process.env.AUTH_SECRET ?? "";
  const config = {
    MONGODB_URI: has("MONGODB_URI"),
    AUTH_SECRET: secret.length >= 32 ? "ok" : secret ? "too short (needs 32+ characters)" : "missing",
    CLOUDINARY: has("CLOUDINARY_CLOUD_NAME") && has("CLOUDINARY_API_KEY") && has("CLOUDINARY_API_SECRET"),
    NEXT_PUBLIC_SITE_URL: has("NEXT_PUBLIC_SITE_URL"),
    ADMIN_EMAIL_AND_PASSWORD: has("ADMIN_EMAIL") && has("ADMIN_PASSWORD"),
    optional: {
      pusher: has("PUSHER_APP_ID") && has("PUSHER_KEY") && has("PUSHER_SECRET") && has("NEXT_PUBLIC_PUSHER_KEY"),
      resend: has("RESEND_API_KEY"),
      gemini: has("GEMINI_API_KEY"),
      webPush: has("NEXT_PUBLIC_VAPID_PUBLIC_KEY") && has("VAPID_PRIVATE_KEY"),
    },
  };

  let database = "connected";
  let adminExists: boolean | null = null;
  try {
    await connectDB();
    const { default: User } = await import("@/models/User");
    adminExists = !!(await User.exists({ role: "admin", disabled: { $ne: true } }));
  } catch (e) {
    console.error("health: database check failed", e);
    database = describeServerError(e);
  }

  const ok = config.MONGODB_URI && config.AUTH_SECRET === "ok" && config.CLOUDINARY && database === "connected" && adminExists === true;
  const hints: string[] = [];
  if (adminExists === false) hints.push(config.ADMIN_EMAIL_AND_PASSWORD ? "No admin yet: it is created on the first database connection — reload this page." : "No admin yet: set ADMIN_EMAIL and ADMIN_PASSWORD, redeploy, then reload this page.");
  if (config.AUTH_SECRET !== "ok") hints.push("Set AUTH_SECRET to a random string of 32+ characters and redeploy.");

  return NextResponse.json(
    { ok, node: process.version, config, database, adminExists, hints },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } }
  );
}
