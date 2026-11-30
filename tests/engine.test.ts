/**
 * Integration tests for the auction engine against a real (in-memory) MongoDB
 * replica set, so transactions and the optimistic-concurrency bid path run for real.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import type mongooseType from "mongoose";

vi.mock("@/lib/realtime", () => ({ publish: vi.fn(async () => {}), auctionChannel: (id: string) => `auction-${id}` }));

let rs: MongoMemoryReplSet;
let mongoose: typeof mongooseType;
let engine: typeof import("@/lib/auction/engine");
let models: {
  Player: typeof import("@/models/Player").default;
  Team: typeof import("@/models/League").Team;
  User: typeof import("@/models/User").default;
  AuctionSession: typeof import("@/models/Auction").AuctionSession;
  currentSeason: typeof import("@/models/League").currentSeason;
};

const admin = { sub: "000000000000000000000001", name: "Admin", role: "admin" as const };
const owners: { sub: string; name: string; role: "owner"; teamId: string }[] = [];
const playerIds: string[] = [];

beforeAll(async () => {
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
  process.env.MONGODB_URI = rs.getUri("liigassa_test");
  mongoose = (await import("mongoose")).default;
  engine = await import("@/lib/auction/engine");
  const { default: Player } = await import("@/models/Player");
  const { Team, currentSeason } = await import("@/models/League");
  const { default: User } = await import("@/models/User");
  const { AuctionSession } = await import("@/models/Auction");
  models = { Player, Team, User, AuctionSession, currentSeason };
  const { connectDB } = await import("@/lib/mongodb");
  await connectDB();
  await Promise.all(Object.values(mongoose.models).map((m) => m.createCollection().then(() => m.syncIndexes())));

  const season = await currentSeason();
  for (let i = 0; i < 4; i++) {
    const t = await Team.create({ name: `Team ${i}`, slug: `team-${i}`, crest: "/x.png", seasonId: season._id, purseTotal: 100000, purseRemaining: 100000, squadMin: 2, squadMax: 5,
      positionLimits: { Goalkeeper: { min: 0, max: 2 }, Defender: { min: 0, max: 3 }, Midfielder: { min: 0, max: 3 }, Forward: { min: 0, max: 3 } } });
    const u = await User.create({ name: `Owner ${i}`, email: `o${i}@x.test`, passwordHash: "x", role: "owner", teamId: t._id });
    owners.push({ sub: String(u._id), name: u.name, role: "owner", teamId: String(t._id) });
  }
  const positions = ["Goalkeeper", "Defender", "Midfielder", "Forward"];
  for (let i = 0; i < 6; i++) {
    const p = await Player.create({ fullname: `Player ${i}`, dob: "2000-01-01", email: `p${i}@x.test`, phone: `98765432${10 + i}`, position: positions[i % 4], place: "Anthoor", image: "x", status: "approved", basePrice: 5000 });
    playerIds.push(String(p._id));
  }
});

afterAll(async () => {
  await mongoose?.disconnect();
  await rs?.stop();
});

describe("auction engine", () => {
  it("builds a queue and puts the first player on the block", async () => {
    await engine.runCommand(admin, { cmd: "build_queue", order: "registration", source: "approved" });
    await engine.runCommand(admin, { cmd: "start" });
    await engine.runCommand(admin, { cmd: "next" });
    const snap = await engine.getSnapshot();
    expect(snap.status).toBe("live");
    expect(snap.lot.player?._id).toBe(playerIds[0]);
    expect(snap.lot.minNextBid).toBe(5000);
    expect(snap.counts.queue).toBe(5);
  });

  it("rejects bids from a team that is already leading and bids below minimum", async () => {
    await engine.placeBid(owners[0], 5000);
    await expect(engine.placeBid(owners[0], 7000)).rejects.toMatchObject({ status: 422 });
    await expect(engine.placeBid(owners[1], 5500)).rejects.toMatchObject({ status: 409 });
  });

  it("accepts exactly one of many simultaneous bids at the same price", async () => {
    const before = await models.AuctionSession.findOne().lean();
    const results = await Promise.allSettled(owners.slice(1).flatMap((o) => [engine.placeBid(o, 6000), engine.placeBid(o, 6000)]));
    const ok = results.filter((r) => r.status === "fulfilled");
    expect(ok).toHaveLength(1);
    const after = await models.AuctionSession.findOne().lean();
    expect(after!.currentBid).toBe(6000);
    expect(after!.version).toBe(before!.version + 1);
  });

  it("sells to the leader on close and deducts the purse", async () => {
    const leader = (await models.AuctionSession.findOne().lean())!.currentBidTeamId!;
    await engine.runCommand(admin, { cmd: "close", force: true });
    const p = await models.Player.findById(playerIds[0]).lean();
    const t = await models.Team.findById(leader).lean();
    expect(p!.status).toBe("sold");
    expect(p!.soldPrice).toBe(6000);
    expect(String(p!.teamId)).toBe(String(leader));
    expect(t!.purseRemaining).toBe(94000);
  });

  it("undoes the last sale and refunds the purse", async () => {
    await engine.runCommand(admin, { cmd: "undo_sale" });
    const p = await models.Player.findById(playerIds[0]).lean();
    expect(p!.status).toBe("in_pool");
    expect(p!.teamId).toBeUndefined();
    const teams = await models.Team.find().lean();
    expect(teams.every((t) => t.purseRemaining === 100000)).toBe(true);
    const s = await models.AuctionSession.findOne().lean();
    expect(String(s!.queue[0])).toBe(playerIds[0]);
  });

  it("marks unsold, then re-auctions with a base price cut", async () => {
    await engine.runCommand(admin, { cmd: "next" });
    await engine.runCommand(admin, { cmd: "close", force: true }); // no bids → unsold
    expect((await models.Player.findById(playerIds[0]).lean())!.status).toBe("unsold");

    // clear the rest of the queue as unsold
    for (;;) {
      const s = await models.AuctionSession.findOne().lean();
      if (!s!.queue.length) break;
      await engine.runCommand(admin, { cmd: "next" });
      await engine.runCommand(admin, { cmd: "unsold" });
    }
    await engine.runCommand(admin, { cmd: "reauction", basePriceCutPct: 20 });
    const s = await models.AuctionSession.findOne().lean();
    expect(s!.round).toBe(2);
    expect(s!.queue).toHaveLength(6);
    const p = await models.Player.findById(playerIds[0]).lean();
    expect(p!.status).toBe("in_pool");
    expect(p!.basePrice).toBe(4000);
  });

  it("blocks bids when paused and resumes with the remaining time", async () => {
    await engine.runCommand(admin, { cmd: "next" });
    await engine.runCommand(admin, { cmd: "pause" });
    await expect(engine.placeBid(owners[2], 4000)).rejects.toMatchObject({ status: 422 });
    await engine.runCommand(admin, { cmd: "resume" });
    await expect(engine.placeBid(owners[2], 4000)).resolves.toMatchObject({ amount: 4000 });
  });

  it("refuses a sale the team can't afford", async () => {
    await expect(engine.runCommand(admin, { cmd: "sell", teamId: owners[3].teamId, amount: 200000 })).rejects.toMatchObject({ status: 409 });
  });

  it("ends, refuses to start again, then reopens with sales kept", async () => {
    // sell the player on the block so there is a sale to keep
    await engine.runCommand(admin, { cmd: "sell", teamId: owners[2].teamId, amount: 4000 });
    const soldBefore = (await engine.getSnapshot()).counts.sold;
    expect(soldBefore).toBeGreaterThan(0);
    await engine.runCommand(admin, { cmd: "end" });
    await expect(engine.runCommand(admin, { cmd: "start" })).rejects.toMatchObject({ status: 409 });
    await engine.runCommand(admin, { cmd: "reopen" });
    const snap = await engine.getSnapshot();
    expect(snap.status).toBe("paused");
    expect(snap.counts.sold).toBe(soldBefore);
  });

  it("resets everything back to the beginning (only with RESET typed)", async () => {
    await engine.runCommand(admin, { cmd: "end" });
    await expect(engine.runCommand(admin, { cmd: "reset", confirm: "reset" })).rejects.toMatchObject({ status: 400 });
    await engine.runCommand(admin, { cmd: "reset", confirm: "RESET" });
    const snap = await engine.getSnapshot();
    expect(snap.status).toBe("setup");
    expect(snap.round).toBe(1);
    expect(snap.counts).toEqual({ queue: 0, sold: 0, unsold: 0 });
    expect(snap.recentSales).toHaveLength(0);
    expect(snap.bids).toHaveLength(0);
    expect(snap.lot.player).toBeNull();
    for (const t of snap.teams) expect(t.purseRemaining).toBe(t.purseTotal);
    const statuses = await models.Player.find({ _id: { $in: playerIds } }).select("status soldPrice teamId").lean();
    expect(statuses.every((p) => p.status === "approved" && p.soldPrice == null && p.teamId == null)).toBe(true);

    // …and a fresh auction can run again
    await engine.runCommand(admin, { cmd: "build_queue", order: "registration", source: "approved" });
    await engine.runCommand(admin, { cmd: "start" });
    await engine.runCommand(admin, { cmd: "next" });
    expect((await engine.getSnapshot()).lot.player?._id).toBe(playerIds[0]);
  });
});
