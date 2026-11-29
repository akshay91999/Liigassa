/**
 * Pure auction rules — no DB, no clock. Every check the server makes on a bid
 * lives here so it can be unit-tested and reused by the owner UI to explain
 * why a button is disabled.
 */

export const POSITION_KEYS = ["Goalkeeper", "Defender", "Midfielder", "Forward"] as const;
export type PositionKey = (typeof POSITION_KEYS)[number];

export interface Increment {
  upTo: number;
  step: number;
}

export interface TeamState {
  id: string;
  purseRemaining: number;
  squadMin: number;
  squadMax: number;
  squadCount: number;
  positionCounts: Record<PositionKey, number>;
  positionLimits: Record<PositionKey, { min: number; max: number }>;
}

export interface LotState {
  status: "setup" | "live" | "paused" | "ended";
  playerId: string | null;
  playerPosition: PositionKey | null;
  basePrice: number;
  currentBid: number | null;
  currentBidTeamId: string | null;
  endsAtMs: number | null;
}

export function stepFor(current: number, increments: Increment[]): number {
  const band = [...increments].sort((a, b) => a.upTo - b.upTo).find((i) => current < i.upTo);
  return band?.step ?? increments[increments.length - 1]?.step ?? 1000;
}

/** Lowest valid bid: the base price if nobody has bid, otherwise current + step. */
export function minNextBid(lot: Pick<LotState, "basePrice" | "currentBid">, increments: Increment[]): number {
  if (lot.currentBid == null) return lot.basePrice;
  return lot.currentBid + stepFor(lot.currentBid, increments);
}

/** Money a team must keep back so it can still fill its minimum squad at the cheapest base price. */
export function reserveNeeded(team: TeamState, minBase: number): number {
  const slotsAfter = Math.max(0, team.squadMin - (team.squadCount + 1));
  return slotsAfter * minBase;
}

/** Highest amount this team may bid right now (purse minus reserve). */
export function maxAffordable(team: TeamState, minBase: number): number {
  return Math.max(0, team.purseRemaining - reserveNeeded(team, minBase));
}

/** Slots still needed to meet position minimums if this team buys a player at `pos`. */
export function unmetMinimumsAfter(team: TeamState, pos: PositionKey): number {
  return POSITION_KEYS.reduce((sum, p) => {
    const have = team.positionCounts[p] + (p === pos ? 1 : 0);
    return sum + Math.max(0, team.positionLimits[p].min - have);
  }, 0);
}

export type BidError =
  | "not_live"
  | "no_player"
  | "time_up"
  | "already_leading"
  | "too_low"
  | "over_purse"
  | "squad_full"
  | "position_full"
  | "position_minimums";

export const BID_ERROR_TEXT: Record<BidError, string> = {
  not_live: "Bidding is paused",
  no_player: "No player is on the block",
  time_up: "Time's up for this player",
  already_leading: "You're already the highest bidder",
  too_low: "Someone bid higher. Bid again",
  over_purse: "This bid would leave too little purse to fill your squad",
  squad_full: "Your squad is full",
  position_full: "You've reached the limit for this position",
  position_minimums: "You need these slots for other positions",
};

export function validateBid(args: {
  lot: LotState;
  team: TeamState;
  amount: number;
  increments: Increment[];
  minBase: number;
  nowMs: number;
}): BidError | null {
  const { lot, team, amount, increments, minBase, nowMs } = args;
  if (lot.status !== "live") return "not_live";
  if (!lot.playerId || !lot.playerPosition) return "no_player";
  if (lot.endsAtMs != null && nowMs >= lot.endsAtMs) return "time_up";
  if (lot.currentBidTeamId === team.id) return "already_leading";
  if (!Number.isFinite(amount) || amount < minNextBid(lot, increments)) return "too_low";
  if (team.squadCount >= team.squadMax) return "squad_full";
  const pos = lot.playerPosition;
  if (team.positionCounts[pos] >= team.positionLimits[pos].max) return "position_full";
  const slotsLeftAfter = team.squadMax - (team.squadCount + 1);
  if (unmetMinimumsAfter(team, pos) > slotsLeftAfter) return "position_minimums";
  if (amount > maxAffordable(team, minBase)) return "over_purse";
  return null;
}

/** Anti-sniping: a bid inside the last `windowSec` pushes the deadline out to now + windowSec. */
export function extendDeadline(endsAtMs: number, nowMs: number, windowSec: number): number {
  const windowMs = windowSec * 1000;
  return endsAtMs - nowMs < windowMs ? nowMs + windowMs : endsAtMs;
}

/** Fisher–Yates shuffle (injectable RNG for tests). */
export function shuffle<T>(xs: T[], rand: () => number = Math.random): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
