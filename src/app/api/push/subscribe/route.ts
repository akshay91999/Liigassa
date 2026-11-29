import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/mongodb";
import { getSession } from "@/lib/auth";
import { PUSH_TOPICS, PushSub } from "@/models/PushSub";

export const runtime = "nodejs";

const schema = z.object({
  subscription: z.object({
    endpoint: z.string().url().max(1000),
    keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }),
  }),
  topics: z.array(z.enum(PUSH_TOPICS)).max(3).default(["auction", "matches"]),
});

export async function POST(req: NextRequest) {
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid subscription" }, { status: 400 });
  // Only accept real push-service endpoints over https.
  if (!parsed.data.subscription.endpoint.startsWith("https://")) return NextResponse.json({ error: "Invalid subscription" }, { status: 400 });
  await connectDB();
  const s = await getSession();
  await PushSub.updateOne(
    { endpoint: parsed.data.subscription.endpoint },
    { $set: { keys: parsed.data.subscription.keys, topics: parsed.data.topics, ...(s ? { userId: s.sub } : {}) } },
    { upsert: true }
  );
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const { endpoint } = (await req.json().catch(() => ({}))) as { endpoint?: string };
  if (!endpoint) return NextResponse.json({ error: "Missing endpoint" }, { status: 400 });
  await connectDB();
  await PushSub.deleteOne({ endpoint });
  return NextResponse.json({ ok: true });
}
