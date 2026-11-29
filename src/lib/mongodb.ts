import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI as string;

if (!MONGODB_URI) {
  throw new Error("⚠️ Please define MONGODB_URI in .env.local");
}

// Cache the connection across hot reloads and serverless invocations.
interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
  bootstrap: Promise<void> | null;
}

declare global {
  var mongoose: MongooseCache | undefined;
}

const cached: MongooseCache = global.mongoose || { conn: null, promise: null, bootstrap: null };

if (!global.mongoose) {
  global.mongoose = cached;
}

export async function connectDB() {
  if (cached.conn && cached.bootstrap) {
    await cached.bootstrap;
    return cached.conn;
  }

  if (!cached.promise) {
    cached.promise = mongoose.connect(MONGODB_URI).then((m) => m);
  }
  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null; // allow a retry on the next request
    throw e;
  }

  // First connection in this process: make sure the database is set up
  // (indexes, season, first admin, default teams, legacy migration).
  // Skipped under tests, which build their own fixtures.
  if (!cached.bootstrap) {
    cached.bootstrap = process.env.VITEST || process.env.LIIGASSA_SKIP_BOOTSTRAP
      ? Promise.resolve()
      : import("./bootstrap")
          .then(({ runBootstrap }) => runBootstrap({ log: (m) => console.info(`[liigassa setup] ${m}`) }))
          .catch((e) => {
            console.error("[liigassa setup] failed", e);
            cached.bootstrap = null; // try again on the next connection
          });
  }
  await cached.bootstrap;
  return cached.conn;
}
