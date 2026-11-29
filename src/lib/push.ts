import "server-only";
import { sendNotification, setVapidDetails } from "web-push";
import { PushSub, type PushTopic } from "@/models/PushSub";

let ready: boolean | null = null;
function configure() {
  if (ready !== null) return ready;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  ready = !!(pub && priv);
  if (ready) setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@example.com", pub!, priv!);
  return ready;
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

/** Fire-and-forget web push to a topic or to specific users. Expired subscriptions are pruned. */
export async function sendPush(target: { topic?: PushTopic; userIds?: string[] }, payload: PushPayload) {
  if (!configure()) return;
  try {
    const q = target.userIds ? { userId: { $in: target.userIds } } : { topics: target.topic };
    const subs = await PushSub.find(q).limit(5000).lean();
    const body = JSON.stringify(payload);
    const dead: string[] = [];
    await Promise.allSettled(
      subs.map((s) =>
        sendNotification({ endpoint: s.endpoint, keys: s.keys }, body, { TTL: 3600 }).catch((e: { statusCode?: number }) => {
          if (e.statusCode === 404 || e.statusCode === 410) dead.push(s.endpoint);
        })
      )
    );
    if (dead.length) await PushSub.deleteMany({ endpoint: { $in: dead } });
  } catch (e) {
    console.error("sendPush failed", e);
  }
}
