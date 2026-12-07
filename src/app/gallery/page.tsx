import type { Metadata } from "next";
import { connectDB } from "@/lib/mongodb";
import { Album } from "@/models/Content";
import GalleryView, { type GalleryAlbum } from "./GalleryView";

export const metadata: Metadata = { title: "Gallery", description: "Photos from Red Star Liigassa matchdays, auctions and finals.", alternates: { canonical: "/gallery" } };
export const revalidate = 300;

/** Shown only if the database is unreachable (the same photos are seeded as the "Season 1" album). */
const FALLBACK: GalleryAlbum = {
  id: "season-1",
  title: "Season 1",
  seasonName: "Season 1",
  photos: Array.from({ length: 19 }, (_, i) => ({ url: `/previousseason/prevseason${i + 1}.jpeg` })),
};

export default async function GalleryPage() {
  let albums: GalleryAlbum[] = [];
  try {
    await connectDB();
    // Newest season first; within a season, newest album first.
    const docs = await Album.find({ published: true }).sort({ seasonName: -1, createdAt: -1 }).lean();
    albums = docs.map((a) => ({ id: String(a._id), title: a.title, seasonName: a.seasonName, photos: a.photos.map((p) => ({ url: p.url, caption: p.caption })) }));
  } catch (e) {
    console.error("gallery albums unavailable", (e as Error).message);
  }
  return <GalleryView albums={albums.length ? albums : [FALLBACK]} />;
}
