import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import bcrypt from "bcryptjs";
import type mongooseType from "mongoose";

let rs: MongoMemoryReplSet;
let mongoose: typeof mongooseType;

beforeAll(async () => {
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
  process.env.MONGODB_URI = rs.getUri("liigassa_bootstrap");
  process.env.ADMIN_EMAIL = "Admin@Liigassa.test";
  process.env.ADMIN_PASSWORD = "first-password";
  mongoose = (await import("mongoose")).default;
  const { connectDB } = await import("@/lib/mongodb"); // bootstrap is skipped under VITEST; we call it directly
  await connectDB();
  // a legacy Season 2 registration
  await mongoose.connection.collection("players").insertOne({ fullname: "Old Keeper", dob: "1999-01-01", email: "k@x.test", phone: "9876543210", position: "Keeper", place: "Anthoor", image: "x", createdAt: new Date() });
});

afterAll(async () => {
  await mongoose?.disconnect();
  await rs?.stop();
});

describe("automatic database setup", () => {
  it("creates the admin, season, default teams and migrates old registrations", async () => {
    const { runBootstrap } = await import("@/lib/bootstrap");
    await runBootstrap();
    const { default: User } = await import("@/models/User");
    const { Team, Season } = await import("@/models/League");
    const { default: Player } = await import("@/models/Player");

    const admin = await User.findOne({ role: "admin" }).select("+passwordHash").lean();
    expect(admin?.email).toBe("admin@liigassa.test");
    expect(await bcrypt.compare("first-password", admin!.passwordHash)).toBe(true);
    expect(await Season.countDocuments({ isCurrent: true })).toBe(1);
    expect(await Season.countDocuments()).toBe(3);
    expect(await Team.countDocuments()).toBe(7);
    expect(await Team.exists({ slug: "choramukk-fc", crest: "/teams/team1.jpeg" })).not.toBeNull();
    const { Album } = await import("@/models/Content");
    const s1 = await Album.findOne({ slug: "season-1" }).lean();
    expect(s1?.photos).toHaveLength(19);
    expect(s1?.seasonName).toBe("Season 1");
    const pastSeasons = await Season.find({ isCurrent: false }).sort({ number: 1 }).lean();
    expect(pastSeasons.map((x) => [x.name, x.championName ?? null])).toEqual([["Season 1", "United FC Anthoor"], ["Season 2", "Turbo Strikers"]]);
    expect((await Season.findOne({ isCurrent: true }).lean())?.number).toBe(3);
    const old = await Player.findOne({ email: "k@x.test" }).lean();
    expect(old).toMatchObject({ position: "Goalkeeper", status: "pending", regNo: "LG-0001" });
  });

  it("is idempotent and never re-adds deleted teams or overwrites the admin", async () => {
    const { runBootstrap } = await import("@/lib/bootstrap");
    const { default: User } = await import("@/models/User");
    const { Team } = await import("@/models/League");
    await Team.deleteMany({ slug: "oruma-fc" });
    process.env.ADMIN_PASSWORD = "changed-in-env";
    await runBootstrap();
    expect(await Team.countDocuments()).toBe(6);
    expect(await User.countDocuments({ role: "admin" })).toBe(1);
    const admin = await User.findOne({ role: "admin" }).select("+passwordHash").lean();
    expect(await bcrypt.compare("first-password", admin!.passwordHash)).toBe(true);
  });

  it("swaps untouched Season 2 default teams for the Season 3 clubs, once", async () => {
    const { runBootstrap } = await import("@/lib/bootstrap");
    const { Team, Season } = await import("@/models/League");
    const season = await Season.findOne({ isCurrent: true }).lean();
    // simulate a database seeded by an early build
    await Team.deleteOne({ slug: "choramukk-fc" });
    await Team.create({ name: "Trouble Corner FC", slug: "trouble-corner-fc", crest: "/teams/team1.png", seasonId: season!._id, purseTotal: 1, purseRemaining: 1 });
    await Team.create({ name: "Custom FC", slug: "custom-fc", crest: "/teams/team2.png", seasonId: season!._id, purseTotal: 1, purseRemaining: 1 });
    await mongoose.connection.collection("counters").deleteOne({ _id: "bootstrap:season3-teams" } as never);
    await runBootstrap();
    const swapped = await Team.findOne({ crest: "/teams/team1.jpeg", slug: "choramukk-fc" }).lean();
    expect(swapped?.name).toBe("Choramukk FC");
    expect(await Team.exists({ slug: "trouble-corner-fc" })).toBeNull();
    // slot 2's Season 3 club already exists, so the other old-crest team is left alone
    expect(await Team.exists({ slug: "custom-fc" })).not.toBeNull();
  });

  it("resets the admin password only when asked", async () => {
    const { runBootstrap } = await import("@/lib/bootstrap");
    const { default: User } = await import("@/models/User");
    await runBootstrap({ resetAdminPassword: true });
    const admin = await User.findOne({ role: "admin" }).select("+passwordHash").lean();
    expect(await bcrypt.compare("changed-in-env", admin!.passwordHash)).toBe(true);
  });
});
