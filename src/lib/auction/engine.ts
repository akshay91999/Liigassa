import "server-only";
import mongoose, { Types } from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { HttpError } from "@/lib/auth";
import type { SessionPayload } from "@/lib/session";
import Player, { type PlayerStatus } from "@/models/Player";
import { Season, Team, audit, currentSeason, type ITeam } from "@/models/League";
import { AuctionSession, Bid, type IAuctionSession, type Increment } from "@/models/Auction";
import { publish } from "@/lib/realtime";
import { sendPush } from "@/lib/push";
import { publicPlayer, type PublicPlayer } from "@/lib/serialize";
import {
  BID_ERROR_TEXT, POSITION_KEYS, extendDeadline, maxAffordable, minNextBid, shuffle, validateBid,
  type LotState, type PositionKey, type TeamState,
} from "./rules";

/* ───────────────────────── helpers ───────────────────────── */

const oid = (id: string | Types.ObjectId) => (typeof id === "string" ? new Types.ObjectId(id) : id);
const asPos = (p: string): PositionKey => (p === "Keeper" ? "Goalkeeper" : (p as PositionKey));

async function sessionFor(seasonId: Types.ObjectId) {
  return AuctionSession.findOneAndUpdate(
    { seasonId },
    { $setOnInsert: { seasonId } },
    { upsert: true, returnDocument: "after" }
  ) as Promise<IAuctionSession>;
}

async function teamStates(seasonId: Types.ObjectId): Promise<(TeamState & { doc: ITeam })[]> {
  const [teams, counts] = await Promise.all([
    Team.find({ seasonId }).sort({ name: 1 }),
    Player.aggregate<{ _id: { team: Types.ObjectId; pos: string }; n: number }>([
      { $match: { status: "sold", seasonId } },
      { $group: { _id: { team: "$teamId", pos: "$position" }, n: { $sum: 1 } } },
    ]),
  ]);
  return teams.map((t) => {
    const positionCounts = Object.fromEntries(POSITION_KEYS.map((p) => [p, 0])) as Record<PositionKey, number>;
    for (const c of counts) if (String(c._id.team) === String(t._id)) positionCounts[asPos(c._id.pos)] += c.n;
    const limits = t.positionLimits as unknown as Record<PositionKey, { min: number; max: number }>;
    return {
      doc: t,
      id: String(t._id),
      purseRemaining: t.purseRemaining,
      squadMin: t.squadMin,
      squadMax: t.squadMax,
      squadCount: Object.values(positionCounts).reduce((a, b) => a + b, 0),
      positionCounts,
      positionLimits: Object.fromEntries(POSITION_KEYS.map((p) => [p, { min: limits[p]?.min ?? 0, max: limits[p]?.max ?? 99 }])) as TeamState["positionLimits"],
    };
  });
}

/** Cheapest base price still in play (used for purse reserve). */
async function minBasePrice(s: IAuctionSession): Promise<number> {
  const r = await Player.aggregate<{ m: number }>([
    { $match: { seasonId: s.seasonId, status: { $in: ["approved", "in_pool", "unsold"] } } },
    { $group: { _id: null, m: { $min: { $ifNull: ["$basePrice", s.defaultBasePrice] } } } },
  ]);
  return r[0]?.m ?? s.defaultBasePrice;
}

async function withTxn<T>(fn: (session: mongoose.ClientSession) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let out!: T;
    await session.withTransaction(async () => {
      out = await fn(session);
    });
    return out;
  } finally {
    await session.endSession();
  }
}

/* ───────────────────────── public snapshot ───────────────────────── */

export interface AuctionSnapshot {
  serverNow: string;
  version: number;
  season: { id: string; name: string; slug: string };
  status: IAuctionSession["status"];
  round: number;
  bidTimerSec: number;
  antiSnipeSec: number;
  increments: Increment[];
  lot: {
    player: PublicPlayer | null;
    basePrice: number | null;
    currentBid: number | null;
    leadingTeamId: string | null;
    endsAt: string | null;
    pausedRemainingMs: number | null;
    minNextBid: number | null;
  };
  bids: { teamId: string; amount: number; at: string }[];
  teams: {
    _id: string; name: string; slug: string; crest: string; primaryColor: string;
    purseTotal: number; purseRemaining: number; squadMin: number; squadMax: number; squadCount: number;
    positionCounts: Record<PositionKey, number>; positionLimits: Record<PositionKey, { min: number; max: number }>;
    maxBid: number;
  }[];
  recentSales: { player: PublicPlayer; teamId: string; amount: number; at: string }[];
  upNext: PublicPlayer[];
  counts: { queue: number; sold: number; unsold: number };
}

export async function getSnapshot(): Promise<AuctionSnapshot> {
  await connectDB();
  const season = await currentSeason();
  const s = await sessionFor(season._id as Types.ObjectId);
  const [teams, minBase, current, bids, soldCount, unsoldCount] = await Promise.all([
    teamStates(s.seasonId),
    minBasePrice(s),
    s.currentPlayerId ? Player.findById(s.currentPlayerId).lean() : null,
    s.currentPlayerId ? Bid.find({ sessionId: s._id, playerId: s.currentPlayerId }).sort({ createdAt: -1 }).limit(12).lean() : [],
    Player.countDocuments({ seasonId: s.seasonId, status: "sold" }),
    Player.countDocuments({ seasonId: s.seasonId, status: "unsold" }),
  ]);
  const recent = s.sales.slice(-10).reverse();
  const [recentPlayers, nextPlayers] = await Promise.all([
    Player.find({ _id: { $in: recent.map((r) => r.playerId) } }).lean(),
    Player.find({ _id: { $in: s.queue.slice(0, 6) } }).lean(),
  ]);
  const basePrice = current ? current.basePrice ?? s.currentBasePrice ?? s.defaultBasePrice : null;

  return {
    serverNow: new Date().toISOString(),
    version: s.version,
    season: { id: String(season._id), name: season.name, slug: season.slug },
    status: s.status,
    round: s.round,
    bidTimerSec: s.bidTimerSec,
    antiSnipeSec: s.antiSnipeSec,
    increments: s.increments.map((i) => ({ upTo: i.upTo, step: i.step })),
    lot: {
      player: current ? publicPlayer(current) : null,
      basePrice,
      currentBid: s.currentBid ?? null,
      leadingTeamId: s.currentBidTeamId ? String(s.currentBidTeamId) : null,
      endsAt: s.endsAt ? s.endsAt.toISOString() : null,
      pausedRemainingMs: s.pausedRemainingMs ?? null,
      minNextBid: current ? minNextBid({ basePrice: basePrice!, currentBid: s.currentBid ?? null }, s.increments) : null,
    },
    bids: bids.map((b) => ({ teamId: String(b.teamId), amount: b.amount, at: b.createdAt.toISOString() })),
    teams: teams.map((t) => ({
      _id: t.id, name: t.doc.name, slug: t.doc.slug, crest: t.doc.crest, primaryColor: t.doc.primaryColor,
      purseTotal: t.doc.purseTotal, purseRemaining: t.purseRemaining, squadMin: t.squadMin, squadMax: t.squadMax,
      squadCount: t.squadCount, positionCounts: t.positionCounts, positionLimits: t.positionLimits,
      maxBid: maxAffordable(t, minBase),
    })),
    recentSales: recent
      .map((r) => {
        const p = recentPlayers.find((x) => String(x._id) === String(r.playerId));
        return p ? { player: publicPlayer(p), teamId: String(r.teamId), amount: r.amount, at: new Date(r.at).toISOString() } : null;
      })
      .filter((x): x is NonNullable<typeof x> => !!x),
    upNext: s.queue
      .slice(0, 6)
      .map((id) => nextPlayers.find((p) => String(p._id) === String(id)))
      .filter((p): p is NonNullable<typeof p> => !!p)
      .map(publicPlayer),
    counts: { queue: s.queue.length, sold: soldCount, unsold: unsoldCount },
  };
}

/* ───────────────────────── owner: bid ───────────────────────── */

export async function placeBid(owner: SessionPayload, amount: number) {
  if (!owner.teamId) throw new HttpError(403, "Your account isn't linked to a team");
  await connectDB();
  const season = await currentSeason();
  const s = await sessionFor(season._id as Types.ObjectId);
  if (!s.currentPlayerId) throw new HttpError(409, BID_ERROR_TEXT.no_player);

  const [player, teams, minBase] = await Promise.all([Player.findById(s.currentPlayerId).lean(), teamStates(s.seasonId), minBasePrice(s)]);
  const team = teams.find((t) => t.id === owner.teamId);
  if (!player || !team) throw new HttpError(404, "Team or player not found");

  const now = Date.now();
  const basePrice = player.basePrice ?? s.currentBasePrice ?? s.defaultBasePrice;
  const lot: LotState = {
    status: s.status,
    playerId: String(s.currentPlayerId),
    playerPosition: asPos(player.position),
    basePrice,
    currentBid: s.currentBid ?? null,
    currentBidTeamId: s.currentBidTeamId ? String(s.currentBidTeamId) : null,
    endsAtMs: s.endsAt ? s.endsAt.getTime() : null,
  };
  const err = validateBid({ lot, team, amount, increments: s.increments, minBase, nowMs: now });
  if (err) throw new HttpError(err === "too_low" ? 409 : 422, BID_ERROR_TEXT[err], { code: err, minNextBid: minNextBid(lot, s.increments) });

  const endsAt = new Date(extendDeadline(lot.endsAtMs ?? now + s.bidTimerSec * 1000, now, s.antiSnipeSec));

  // Optimistic concurrency: only succeeds if nothing changed since we read the session.
  const updated = await AuctionSession.findOneAndUpdate(
    { _id: s._id, version: s.version, status: "live", currentPlayerId: s.currentPlayerId, endsAt: { $gt: new Date(now) } },
    { $set: { currentBid: amount, currentBidTeamId: oid(owner.teamId), endsAt }, $inc: { version: 1 } },
    { returnDocument: "after" }
  );
  if (!updated) {
    const fresh = await AuctionSession.findById(s._id).lean();
    const nextMin = fresh?.currentBid != null ? minNextBid({ basePrice, currentBid: fresh.currentBid }, s.increments) : basePrice;
    throw new HttpError(409, BID_ERROR_TEXT.too_low, { code: "too_low", minNextBid: nextMin });
  }

  const bid = await Bid.create({ sessionId: s._id, playerId: s.currentPlayerId, teamId: owner.teamId, userId: owner.sub, amount, round: s.round });
  await publish(String(season._id), {
    type: "bid", version: updated.version, playerId: String(s.currentPlayerId), teamId: owner.teamId,
    amount, endsAt: endsAt.toISOString(), at: bid.createdAt.toISOString(),
  });
  return { version: updated.version, amount, endsAt: endsAt.toISOString() };
}

/* ───────────────────────── admin commands ───────────────────────── */

export type AdminCommand =
  | { cmd: "configure"; bidTimerSec?: number; antiSnipeSec?: number; defaultBasePrice?: number; increments?: Increment[] }
  | { cmd: "build_queue"; order: "random" | "tier" | "position" | "registration"; source: "approved" | "unsold" }
  | { cmd: "set_queue"; playerIds: string[] }
  | { cmd: "start" }
  | { cmd: "pause" }
  | { cmd: "resume" }
  | { cmd: "next"; playerId?: string }
  | { cmd: "close"; force?: boolean }
  | { cmd: "sell"; teamId: string; amount: number }
  | { cmd: "unsold" }
  | { cmd: "skip" }
  | { cmd: "undo_sale" }
  | { cmd: "reauction"; basePriceCutPct?: number }
  | { cmd: "adjust_purse"; teamId: string; delta: number }
  | { cmd: "end" }
  | { cmd: "reopen" }
  | { cmd: "reset"; confirm: string };

const TIER_ORDER: Record<string, number> = { marquee: 0, A: 1, B: 2, C: 3 };
const POS_ORDER: Record<string, number> = { Goalkeeper: 0, Defender: 1, Midfielder: 2, Forward: 3 };

export async function runCommand(actor: SessionPayload, c: AdminCommand) {
  await connectDB();
  const season = await currentSeason();
  const seasonId = season._id as Types.ObjectId;
  const s = await sessionFor(seasonId);
  const now = Date.now();
  let reason: string = c.cmd;
  let extra: { soldTo?: string; amount?: number; playerId?: string } = {};

  const bump = async (set: Record<string, unknown>, extraUpdate: Record<string, unknown> = {}) => {
    const r = await AuctionSession.findOneAndUpdate({ _id: s._id, version: s.version }, { $set: set, $inc: { version: 1 }, ...extraUpdate }, { returnDocument: "after" });
    if (!r) throw new HttpError(409, "The auction changed while you were acting. Try again.");
    return r;
  };
  const clearLot = { currentPlayerId: null, currentBid: null, currentBidTeamId: null, currentBasePrice: null, endsAt: null, pausedRemainingMs: null };

  switch (c.cmd) {
    case "configure": {
      const set: Record<string, unknown> = {};
      if (c.bidTimerSec) set.bidTimerSec = Math.min(600, Math.max(5, c.bidTimerSec));
      if (c.antiSnipeSec !== undefined) set.antiSnipeSec = Math.min(120, Math.max(0, c.antiSnipeSec));
      if (c.defaultBasePrice !== undefined) set.defaultBasePrice = Math.max(0, c.defaultBasePrice);
      if (c.increments?.length) set.increments = [...c.increments].sort((a, b) => a.upTo - b.upTo);
      await bump(set);
      break;
    }

    case "build_queue": {
      if (s.currentPlayerId) throw new HttpError(409, "Finish the current player first");
      const status: PlayerStatus[] = c.source === "unsold" ? ["unsold"] : ["approved", "in_pool"];
      let players = await Player.find({ status: { $in: status }, $or: [{ seasonId }, { seasonId: { $exists: false } }] }).lean();
      if (c.order === "random") players = shuffle(players);
      if (c.order === "tier") players = shuffle(players).sort((a, b) => (TIER_ORDER[a.tier ?? "C"] ?? 3) - (TIER_ORDER[b.tier ?? "C"] ?? 3));
      if (c.order === "position") players = shuffle(players).sort((a, b) => (POS_ORDER[asPos(a.position)] ?? 9) - (POS_ORDER[asPos(b.position)] ?? 9));
      if (c.order === "registration") players.sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
      const ids = players.map((p) => p._id);
      await Player.updateMany({ _id: { $in: ids } }, { $set: { status: "in_pool", seasonId } });
      await bump({ queue: ids });
      extra = { amount: ids.length };
      break;
    }

    case "set_queue": {
      const ids = c.playerIds.map(oid);
      const valid = await Player.countDocuments({ _id: { $in: ids }, status: "in_pool" });
      if (valid !== ids.length) throw new HttpError(400, "The queue can only contain players in the pool");
      await bump({ queue: ids });
      break;
    }

    case "start":
      if (s.status === "ended") throw new HttpError(409, "The auction has ended. Reopen it or reset it to run it again.");
      if (!(await Team.exists({ seasonId }))) throw new HttpError(409, "Add teams before starting");
      await bump({ status: "live", ...(s.currentPlayerId && !s.endsAt ? { endsAt: new Date(now + s.bidTimerSec * 1000) } : {}) });
      if (s.status === "setup") await sendPush({ topic: "auction" }, { title: "The Liigassa auction is LIVE", body: "Watch every bid as it happens.", url: "/auction", tag: "auction" });
      break;

    case "pause": {
      if (s.status !== "live") throw new HttpError(409, "The auction isn't live");
      const remaining = s.endsAt ? Math.max(0, s.endsAt.getTime() - now) : null;
      await bump({ status: "paused", pausedRemainingMs: remaining, endsAt: null });
      break;
    }

    case "resume": {
      if (s.status !== "paused") throw new HttpError(409, "The auction isn't paused");
      const ms = s.currentPlayerId ? Math.max(s.pausedRemainingMs ?? s.bidTimerSec * 1000, 5000) : null;
      await bump({ status: "live", endsAt: ms ? new Date(now + ms) : null, pausedRemainingMs: null });
      break;
    }

    case "next": {
      if (s.status !== "live" && s.status !== "paused") throw new HttpError(409, "Start the auction first");
      if (s.currentPlayerId) throw new HttpError(409, "Sell, mark unsold or skip the current player first");
      const id = c.playerId ? oid(c.playerId) : s.queue[0];
      if (!id) throw new HttpError(409, "The queue is empty. Build a queue or start a re-auction round.");
      const player = await Player.findOne({ _id: id, status: "in_pool" }).lean();
      if (!player) throw new HttpError(409, "That player isn't in the pool");
      const live = s.status === "live";
      await bump(
        {
          currentPlayerId: id,
          currentBasePrice: player.basePrice ?? s.defaultBasePrice,
          currentBid: null,
          currentBidTeamId: null,
          endsAt: live ? new Date(now + s.bidTimerSec * 1000) : null,
          pausedRemainingMs: live ? null : s.bidTimerSec * 1000,
        },
        { $pull: { queue: id } }
      );
      extra = { playerId: String(id) };
      break;
    }

    case "close": {
      if (!s.currentPlayerId) throw new HttpError(409, BID_ERROR_TEXT.no_player);
      if (!c.force && s.endsAt && s.endsAt.getTime() - now > 500) throw new HttpError(409, "The timer is still running");
      if (s.currentBidTeamId && s.currentBid != null) {
        return runCommand(actor, { cmd: "sell", teamId: String(s.currentBidTeamId), amount: s.currentBid });
      }
      return runCommand(actor, { cmd: "unsold" });
    }

    case "sell": {
      if (!s.currentPlayerId) throw new HttpError(409, BID_ERROR_TEXT.no_player);
      if (!Number.isFinite(c.amount) || c.amount < 0) throw new HttpError(400, "Invalid amount");
      const playerId = s.currentPlayerId;
      await withTxn(async (tx) => {
        const team = await Team.findOneAndUpdate(
          { _id: c.teamId, seasonId, purseRemaining: { $gte: c.amount } },
          { $inc: { purseRemaining: -c.amount } },
          { session: tx, returnDocument: "after" }
        );
        if (!team) throw new HttpError(409, "That team can't afford this amount");
        const p = await Player.findOneAndUpdate(
          { _id: playerId, status: "in_pool" },
          { $set: { status: "sold", soldPrice: c.amount, teamId: team._id } },
          { session: tx, returnDocument: "after" }
        );
        if (!p) throw new HttpError(409, "Player is no longer in the pool");
        const r = await AuctionSession.findOneAndUpdate(
          { _id: s._id, version: s.version },
          {
            $set: clearLot,
            $push: { sales: { playerId, teamId: team._id, amount: c.amount, round: s.round, at: new Date() } },
            $inc: { version: 1 },
          },
          { session: tx }
        );
        if (!r) throw new HttpError(409, "The auction changed while you were acting. Try again.");
        extra = { soldTo: team.name, amount: c.amount, playerId: String(playerId) };
      });
      reason = "sold";
      break;
    }

    case "unsold": {
      if (!s.currentPlayerId) throw new HttpError(409, BID_ERROR_TEXT.no_player);
      await Player.updateOne({ _id: s.currentPlayerId, status: "in_pool" }, { $set: { status: "unsold" } });
      extra = { playerId: String(s.currentPlayerId) };
      await bump(clearLot);
      break;
    }

    case "skip": {
      // Put the current player back at the end of the queue (e.g. absent, technical issue).
      if (!s.currentPlayerId) throw new HttpError(409, BID_ERROR_TEXT.no_player);
      await bump(clearLot, { $push: { queue: s.currentPlayerId } });
      break;
    }

    case "undo_sale": {
      if (s.currentPlayerId) throw new HttpError(409, "Finish the current player first");
      const last = s.sales[s.sales.length - 1];
      if (!last) throw new HttpError(409, "No sale to undo");
      await withTxn(async (tx) => {
        await Team.updateOne({ _id: last.teamId }, { $inc: { purseRemaining: last.amount } }, { session: tx });
        await Player.updateOne({ _id: last.playerId }, { $set: { status: "in_pool" }, $unset: { soldPrice: 1, teamId: 1 } }, { session: tx });
        const r = await AuctionSession.findOneAndUpdate(
          { _id: s._id, version: s.version },
          { $pop: { sales: 1 }, $push: { queue: { $each: [last.playerId], $position: 0 } }, $inc: { version: 1 } },
          { session: tx }
        );
        if (!r) throw new HttpError(409, "The auction changed while you were acting. Try again.");
      });
      extra = { playerId: String(last.playerId), amount: last.amount };
      break;
    }

    case "reauction": {
      if (s.currentPlayerId) throw new HttpError(409, "Finish the current player first");
      const unsold = await Player.find({ seasonId, status: "unsold" }).lean();
      if (unsold.length === 0) throw new HttpError(409, "There are no unsold players");
      const cut = Math.min(90, Math.max(0, c.basePriceCutPct ?? 0)) / 100;
      for (const p of unsold) {
        const base = p.basePrice ?? s.defaultBasePrice;
        await Player.updateOne({ _id: p._id }, { $set: { status: "in_pool", basePrice: Math.round((base * (1 - cut)) / 500) * 500 } });
      }
      await bump({ round: s.round + 1, queue: shuffle(unsold.map((p) => p._id)) });
      extra = { amount: unsold.length };
      break;
    }

    case "adjust_purse": {
      const team = await Team.findOne({ _id: c.teamId, seasonId });
      if (!team) throw new HttpError(404, "Team not found");
      if (team.purseRemaining + c.delta < 0) throw new HttpError(400, "Purse can't go below zero");
      team.purseRemaining += c.delta;
      team.purseTotal += c.delta;
      await team.save();
      await bump({});
      extra = { amount: c.delta };
      break;
    }

    case "end":
      if (s.currentPlayerId) throw new HttpError(409, "Finish the current player first");
      await bump({ status: "ended" });
      await Season.updateOne({ _id: seasonId, status: "auction" }, { $set: { status: "ongoing" } });
      break;

    case "reopen":
      // Undo "End auction": everything sold stays sold; the admin resumes from a paused state.
      if (s.status !== "ended") throw new HttpError(409, "The auction hasn't ended");
      await bump({ status: "paused", pausedRemainingMs: null, endsAt: null });
      await Season.updateOne({ _id: seasonId, status: "ongoing" }, { $set: { status: "auction" } });
      break;

    case "reset": {
      // Full restart (e.g. after a test run): every sale is undone and the auction goes back to setup.
      if (c.confirm !== "RESET") throw new HttpError(400, "Type RESET to confirm");
      const teams = await Team.find({ seasonId }).select("_id").lean();
      const teamIds = teams.map((t) => t._id);
      const counts = await withTxn(async (tx) => {
        const players = await Player.updateMany(
          {
            $or: [
              { seasonId, status: { $in: ["in_pool", "sold", "unsold"] } },
              { teamId: { $in: teamIds }, status: "sold" },
            ],
          },
          { $set: { status: "approved" }, $unset: { soldPrice: 1, teamId: 1 } },
          { session: tx },
        );
        // Refill every purse (purseTotal already includes any manual adjustments).
        await Team.updateMany({ seasonId }, [{ $set: { purseRemaining: "$purseTotal" } }], { session: tx, updatePipeline: true });
        const bids = await Bid.deleteMany({ sessionId: s._id }, { session: tx });
        const r = await AuctionSession.findOneAndUpdate(
          { _id: s._id, version: s.version },
          { $set: { ...clearLot, status: "setup", round: 1, queue: [], sales: [] }, $inc: { version: 1 } },
          { session: tx },
        );
        if (!r) throw new HttpError(409, "The auction changed while you were acting. Try again.");
        return { players: players.modifiedCount, bids: bids.deletedCount };
      });
      await Season.updateOne({ _id: seasonId, status: "ongoing" }, { $set: { status: "auction" } });
      extra = { amount: counts.players };
      reason = "reset";
      break;
    }
  }

  await audit(actor, `auction_${c.cmd}`, extra.playerId, { ...c, ...extra } as Record<string, unknown>);
  const fresh = await AuctionSession.findById(s._id).select("version").lean();
  await publish(String(seasonId), { type: "sync", version: fresh?.version ?? s.version + 1, reason, ...extra });
  return { ok: true, ...extra };
}

/** Admin-only view of pools for the console. */
export async function getAdminPools() {
  await connectDB();
  const season = await currentSeason();
  const s = await sessionFor(season._id as Types.ObjectId);
  const [queue, approved, unsold] = await Promise.all([
    Player.find({ _id: { $in: s.queue } }).lean(),
    Player.find({ status: "approved" }).sort({ createdAt: 1 }).lean(),
    Player.find({ seasonId: s.seasonId, status: "unsold" }).lean(),
  ]);
  return {
    queue: s.queue.map((id) => queue.find((p) => String(p._id) === String(id))).filter((p): p is NonNullable<typeof p> => !!p).map(publicPlayer),
    approvedNotQueued: approved.map(publicPlayer),
    unsold: unsold.map(publicPlayer),
    config: { bidTimerSec: s.bidTimerSec, antiSnipeSec: s.antiSnipeSec, defaultBasePrice: s.defaultBasePrice, increments: s.increments.map((i) => ({ upTo: i.upTo, step: i.step })) },
  };
}
