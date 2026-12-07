/** Public address and identity of the site, shared by metadata, sitemap, robots and structured data. */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.NODE_ENV === "production" ? "https://liigassa.online" : "http://localhost:3000")
).replace(/\/+$/, "");

export const SITE_NAME = "Red Star Liigassa";
export const ORGANISER = "Red Star Thaliyil";

/** Absolute URL for a path or an already-absolute link. */
export const abs = (p: string) => (/^https?:\/\//.test(p) ? p : `${SITE_URL}${p.startsWith("/") ? "" : "/"}${p}`);

/** Only the production deployment may be indexed; Vercel previews and dev builds say "noindex". */
export const IS_INDEXABLE = !process.env.VERCEL_ENV || process.env.VERCEL_ENV === "production";

/** Structured-data reference to the league itself (declared once in the root layout). */
export const LEAGUE_REF = { "@id": `${SITE_URL}/#league` };
