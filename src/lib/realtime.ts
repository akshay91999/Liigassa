import "server-only";
import Pusher from "pusher";

let client: Pusher | null | undefined;

function pusher(): Pusher | null {
  if (client !== undefined) return client;
  const { PUSHER_APP_ID, PUSHER_KEY, PUSHER_SECRET, PUSHER_CLUSTER } = process.env;
  client = PUSHER_APP_ID && PUSHER_KEY && PUSHER_SECRET && PUSHER_CLUSTER
    ? new Pusher({ appId: PUSHER_APP_ID, key: PUSHER_KEY, secret: PUSHER_SECRET, cluster: PUSHER_CLUSTER, useTLS: true })
    : null;
  return client;
}

export const auctionChannel = (seasonId: string) => `auction-${seasonId}`;

export type AuctionEvent =
  | { type: "bid"; version: number; playerId: string; teamId: string; amount: number; endsAt: string; at: string }
  | { type: "sync"; version: number; reason: string; soldTo?: string; amount?: number; playerId?: string };

/** Broadcasts to everyone watching. Without Pusher configured, clients fall back to polling. */
export async function publish(seasonId: string, event: AuctionEvent) {
  const p = pusher();
  if (!p) return;
  try {
    await p.trigger(auctionChannel(seasonId), event.type, event);
  } catch (e) {
    console.error("pusher trigger failed", e);
  }
}

/** Generic broadcast (e.g. live match updates on `match-<id>`). */
export async function publishTo(channel: string, event: string, data: Record<string, unknown>) {
  const p = pusher();
  if (!p) return;
  try {
    await p.trigger(channel, event, data);
  } catch (e) {
    console.error("pusher trigger failed", e);
  }
}
