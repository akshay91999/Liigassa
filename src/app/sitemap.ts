import type { MetadataRoute } from "next";
import { connectDB } from "@/lib/mongodb";
import Player, { PUBLIC_STATUSES } from "@/models/Player";
import { Team, currentSeason } from "@/models/League";
import { Match } from "@/models/Match";
import { Album, News } from "@/models/Content";
import { SITE_URL, abs } from "@/lib/site";

export const revalidate = 3600;

type Entry = MetadataRoute.Sitemap[number];

/** Every public page, with player cards and photos listed for Google Images. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const fixed: Entry[] = [
    { url: SITE_URL, changeFrequency: "daily", priority: 1, lastModified: now },
    ...([
      ["/auction", "hourly", 0.9], ["/players", "daily", 0.9], ["/fixtures", "daily", 0.9], ["/standings", "daily", 0.8],
      ["/teams", "weekly", 0.8], ["/stats", "daily", 0.7], ["/news", "daily", 0.7], ["/gallery", "weekly", 0.6],
      ["/about", "monthly", 0.5], ["/register", "monthly", 0.6],
    ] as const).map(([p, changeFrequency, priority]) => ({ url: `${SITE_URL}${p}`, changeFrequency, priority, lastModified: now })),
  ];
  try {
    await connectDB();
    const season = await currentSeason();
    const [players, teams, matches, news, albums] = await Promise.all([
      Player.find({ status: { $in: PUBLIC_STATUSES } }).select("_id updatedAt image cutout").lean(),
      Team.find({ seasonId: season._id }).select("slug updatedAt crest").lean(),
      Match.find({ seasonId: season._id }).select("_id updatedAt").lean(),
      News.find({ published: true }).select("slug updatedAt cover").lean(),
      Album.find({ published: true }).select("photos updatedAt").lean(),
    ]);
    const galleryImages = albums.flatMap((a) => a.photos.map((p) => p.url)).filter(Boolean).slice(0, 1000).map(abs);
    if (galleryImages.length) fixed.find((e) => e.url.endsWith("/gallery"))!.images = galleryImages;
    const at = (d: unknown) => (d instanceof Date ? d : undefined);
    return [
      ...fixed,
      ...players.map((p): Entry => ({ url: `${SITE_URL}/players/${p._id}`, lastModified: at(p.updatedAt), changeFrequency: "weekly", priority: 0.6, images: [abs(p.cutout || p.image)].filter((u) => !u.startsWith(`${SITE_URL}/data:`) && !u.includes("data:")) })),
      ...teams.map((t): Entry => ({ url: `${SITE_URL}/teams/${t.slug}`, lastModified: at((t as { updatedAt?: Date }).updatedAt), changeFrequency: "weekly", priority: 0.7, images: t.crest ? [abs(t.crest)] : undefined })),
      ...matches.map((m): Entry => ({ url: `${SITE_URL}/matches/${m._id}`, lastModified: at((m as { updatedAt?: Date }).updatedAt), changeFrequency: "daily", priority: 0.6 })),
      ...news.map((n): Entry => ({ url: `${SITE_URL}/news/${n.slug}`, lastModified: at((n as { updatedAt?: Date }).updatedAt), changeFrequency: "monthly", priority: 0.6, images: n.cover ? [abs(n.cover)] : undefined })),
    ];
  } catch {
    return fixed;
  }
}
