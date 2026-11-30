/**
 * One-time, idempotent database setup. Runs automatically on the first
 * database connection of each server process (see connectDB), and from
 * `npm run seed`. Every step is safe to repeat.
 *
 *  1. Collections + indexes  — created by Mongoose (syncIndexes) for every model.
 *  2. Current season         — "Season 3" is created if no season is marked current.
 *  3. First admin            — created from ADMIN_EMAIL / ADMIN_PASSWORD if NO admin exists yet.
 *  4. Default teams          — the seven Season 2 clubs, inserted once (never re-added after you delete them).
 *  5. Legacy registrations   — Keeper → Goalkeeper, missing status → pending, missing reg numbers assigned.
 */
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import User from "@/models/User";
import Player from "@/models/Player";
import Counter, { nextSequence } from "@/models/Counter";
import { Season, Team, currentSeason } from "@/models/League";
import { Album } from "@/models/Content";
// Imported so their schemas are registered before syncIndexes runs.
import "@/models/Auction";
import "@/models/Match";
import "@/models/Content";
import "@/models/PushSub";

/** Season 3 clubs (from the "updated team data" commit). Colours are editable in /admin/teams. */
const DEFAULT_TEAMS = [
  { name: "Choramukk FC", crest: "/teams/team1.jpeg", primaryColor: "#c8102e" },
  { name: "Al Royal Falcon United", crest: "/teams/team2.jpeg", primaryColor: "#1d4fb8" },
  { name: "Turbo Strikers", crest: "/teams/team3.jpeg", primaryColor: "#e9b949" },
  { name: "United FC Anthoor", crest: "/teams/team4.jpeg", primaryColor: "#2f6fd6" },
  { name: "FC Camaraderie", crest: "/teams/team5.jpeg", primaryColor: "#3d8bff" },
  { name: "Oruma FC", crest: "/teams/team6.jpeg", primaryColor: "#2fd18a" },
  { name: "FC Dharmakulam", crest: "/teams/team7.jpeg", primaryColor: "#e8354f" },
];

const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

/** Marks a one-off step as done; returns false if it already ran. */
async function once(step: string): Promise<boolean> {
  const r = await Counter.updateOne({ _id: `bootstrap:${step}` }, { $setOnInsert: { seq: 1 } }, { upsert: true });
  return r.upsertedCount === 1;
}

export async function runBootstrap(opts: { log?: (msg: string) => void; resetAdminPassword?: boolean } = {}) {
  const log = opts.log ?? (() => {});

  // 1. collections + indexes
  await Promise.all(Object.values(mongoose.models).map((m) => m.createCollection().catch(() => {}).then(() => m.syncIndexes())));
  log("✔ collections and indexes ready");

  // 2. season
  const season = await currentSeason();
  log(`✔ current season: ${season.name}`);

  // 3. first admin
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const anyAdmin = await User.exists({ role: "admin" });
  if (!anyAdmin && email && password) {
    if (password.length < 8) {
      log("! ADMIN_PASSWORD must be at least 8 characters — admin not created");
    } else {
      await User.create({ name: process.env.ADMIN_NAME || "Liigassa Admin", email, role: "admin", passwordHash: await bcrypt.hash(password, 10) });
      log(`✔ admin created: ${email}`);
    }
  } else if (!anyAdmin) {
    log("! no admin yet — set ADMIN_EMAIL and ADMIN_PASSWORD and restart (or run npm run seed)");
  } else if (opts.resetAdminPassword && email && password) {
    const r = await User.updateOne({ email, role: "admin" }, { $set: { passwordHash: await bcrypt.hash(password, 10), disabled: false } });
    log(r.matchedCount ? `✔ admin password reset for ${email}` : `! no admin with email ${email}`);
  }

  // 4. default teams (only the very first time)
  if (await once("default-teams")) {
    if (!(await Team.exists({ seasonId: season._id }))) {
      const purse = Number(process.env.DEFAULT_PURSE || 300000);
      await Team.insertMany(DEFAULT_TEAMS.map((t) => ({ ...t, slug: slugify(t.name), seasonId: season._id, purseTotal: purse, purseRemaining: purse })));
      log(`✔ ${DEFAULT_TEAMS.length} default teams added`);
    }
  }

  // 4b. one-time fix: early builds seeded the Season 2 clubs. Swap any team that still has
  //     its untouched Season 2 default crest (/teams/teamN.png) for the Season 3 club in that slot.
  if (await once("season3-teams")) {
    let swapped = 0;
    for (let i = 0; i < DEFAULT_TEAMS.length; i++) {
      const next = DEFAULT_TEAMS[i];
      const slug = slugify(next.name);
      if (await Team.exists({ seasonId: season._id, slug })) continue;
      const r = await Team.updateOne(
        { seasonId: season._id, crest: `/teams/team${i + 1}.png` },
        { $set: { name: next.name, slug, crest: next.crest } }
      );
      swapped += r.modifiedCount;
    }
    if (swapped) log(`✔ updated ${swapped} teams to the Season 3 clubs`);
  }

  // 4c. one-time: early AI-photo attempts were all rejected (wrong output format) but still
  //     counted toward the per-player cap. Give the allowance back to players who never got an image.
  if (await once("ai-count-refund-v1")) {
    const r = await Player.updateMany(
      { aiGenerations: { $gt: 0 }, aiImage: { $exists: false }, cutoutBackup: { $exists: false } },
      { $set: { aiGenerations: 0 } }
    );
    if (r.modifiedCount) log(`✔ reset AI photo allowance for ${r.modifiedCount} player(s)`);
  }

  // 4c2. one-time: record the past seasons so their champions can be shown and edited.
  //      Season 1's champion comes from the original site footer; Season 2's is left for the admin.
  if (await once("past-seasons")) {
    if (!season.number) {
      const n = Number(/(\d+)/.exec(season.name)?.[1]);
      if (n) await Season.updateOne({ _id: season._id }, { $set: { number: n } });
    }
    const past = [
      { name: "Season 1", slug: "season-1", number: 1, championName: "United FC Anthoor" },
      { name: "Season 2", slug: "season-2", number: 2, championName: "Turbo Strikers" },
    ];
    for (const s of past) {
      const r = await Season.updateOne({ slug: s.slug }, { $setOnInsert: { ...s, status: "completed", registrationOpen: false, isCurrent: false } }, { upsert: true });
      if (r.upsertedCount) log(`✔ past season recorded: ${s.name}`);
    }
  }

  // 4c3. one-time: Season 2 was won by Turbo Strikers. Databases set up before this was
  //      known have Season 2 with no champion; fill it in without overwriting an admin's entry.
  if (await once("season2-champion")) {
    const r = await Season.updateOne(
      { slug: "season-2", $or: [{ championName: { $exists: false } }, { championName: null }, { championName: "" }] },
      { $set: { championName: "Turbo Strikers" } },
    );
    if (r.modifiedCount) log("✔ Season 2 champion recorded: Turbo Strikers");
  }

  // 4d. one-time: the photos shipped in /public/previousseason are from Season 1.
  //     Make them a normal album so admins can rename, trim or reorder them.
  if (await once("season1-album")) {
    if (!(await Album.exists({ slug: "season-1" }))) {
      await Album.create({
        title: "Season 1",
        slug: "season-1",
        seasonName: "Season 1",
        photos: Array.from({ length: 19 }, (_, i) => ({ url: `/previousseason/prevseason${i + 1}.jpeg` })),
        published: true,
      });
      log("✔ Season 1 gallery album created");
    }
  }

  // 5. legacy registrations (cheap no-ops once migrated)
  const keeper = await Player.updateMany({ position: "Keeper" }, { $set: { position: "Goalkeeper" } });
  const status = await Player.updateMany({ status: { $exists: false } }, { $set: { status: "pending" } });
  const noReg = await Player.find({ regNo: { $exists: false } }).sort({ createdAt: 1 }).select("_id").lean();
  for (const p of noReg) {
    await Player.updateOne({ _id: p._id, regNo: { $exists: false } }, { $set: { regNo: `LG-${String(await nextSequence("playerRegNo")).padStart(4, "0")}` } });
  }
  if (keeper.modifiedCount || status.modifiedCount || noReg.length) {
    log(`✔ migrated registrations: ${keeper.modifiedCount} positions, ${status.modifiedCount} statuses, ${noReg.length} reg numbers`);
  }
}
