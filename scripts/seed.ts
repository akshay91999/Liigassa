/**
 * Manual setup / repair. The same steps also run automatically when the app
 * first connects to the database, so this is optional.
 *
 *   npm run seed                      # set up DB, create first admin if none
 *   npm run seed -- --reset-admin     # reset ADMIN_EMAIL's password to ADMIN_PASSWORD
 */
import mongoose from "mongoose";

process.env.LIIGASSA_SKIP_BOOTSTRAP = "1"; // run it explicitly below with logging

async function main() {
  const { connectDB } = await import("../src/lib/mongodb");
  const { runBootstrap } = await import("../src/lib/bootstrap");
  await connectDB();
  await runBootstrap({ log: console.log, resetAdminPassword: process.argv.includes("--reset-admin") });
  await mongoose.disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await mongoose.disconnect();
  process.exit(1);
});
