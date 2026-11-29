import type { MetadataRoute } from "next";
import { connectDB } from "@/lib/mongodb";
import Player, { PUBLIC_STATUSES } from "@/models/Player";
import { Team } from "@/models/League";
import { Match } from "@/models/Match";
import { News } from "@/models/Content";

export const revalidate = 3600;

const BASE = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const fixed = ["", "/auction", "/players", "/teams", "/fixtures", "/standings", "/stats", "/news", "/gallery", "/about", "/register"].map((p) => ({
    url: `${BASE}${p}`,
    changeFrequency: "daily" as const,
    priority: p === "" ? 1 : 0.7,
  }));
  try {
    await connectDB();
    const [players, teams, matches, news] = await Promise.all([
      Player.find({ status: { $in: PUBLIC_STATUSES } }).select("_id updatedAt").lean(),
      Team.find().select("slug updatedAt").lean(),
      Match.find().select("_id updatedAt").lean(),
      News.find({ published: true }).select("slug updatedAt").lean(),
    ]);
    return [
      ...fixed,
      ...players.map((p) => ({ url: `${BASE}/players/${p._id}`, lastModified: p.updatedAt })),
      ...teams.map((t) => ({ url: `${BASE}/teams/${t.slug}`, lastModified: (t as { updatedAt?: Date }).updatedAt })),
      ...matches.map((m) => ({ url: `${BASE}/matches/${m._id}`, lastModified: (m as { updatedAt?: Date }).updatedAt })),
      ...news.map((n) => ({ url: `${BASE}/news/${n.slug}`, lastModified: (n as { updatedAt?: Date }).updatedAt })),
    ];
  } catch {
    return fixed;
  }
}
