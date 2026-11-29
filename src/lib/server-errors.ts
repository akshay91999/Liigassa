import "server-only";

/**
 * Turns infrastructure failures into a message that tells the organisers what to fix,
 * without exposing secrets, hostnames or stack traces. The full error is logged.
 */
export function describeServerError(e: unknown): string {
  const err = e as { name?: string; message?: string; code?: number; codeName?: string };
  const msg = err?.message ?? "";
  const name = err?.name ?? "";

  if (msg.includes("MONGODB_URI is not set")) return "The server isn't configured: MONGODB_URI is missing.";
  if (msg.includes("AUTH_SECRET")) return "The server isn't configured: AUTH_SECRET is missing or shorter than 32 characters.";
  if (err?.code === 18 || err?.codeName === "AuthenticationFailed" || /bad auth|authentication failed/i.test(msg)) {
    return "The database rejected the username or password in MONGODB_URI.";
  }
  if (name === "MongooseServerSelectionError" || name === "MongoServerSelectionError" || /ENOTFOUND|ECONNREFUSED|timed out|whitelist|IP.*not.*allowed/i.test(msg)) {
    return "The server can't reach the database. Check MONGODB_URI and that MongoDB Atlas Network Access allows 0.0.0.0/0.";
  }
  if (name === "MongoParseError" || /Invalid scheme|URI must include/i.test(msg)) return "MONGODB_URI isn't a valid MongoDB connection string.";
  return "Something went wrong on the server. Try again.";
}
