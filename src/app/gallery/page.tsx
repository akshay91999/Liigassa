import type { Metadata } from "next";
import { connectDB } from "@/lib/mongodb";
import { Album } from "@/models/Content";
import GalleryView, { type GalleryAlbum } from "./GalleryView";

export const metadata: Metadata = { title: "Gallery", description: "Photos from Red Star Liigassa matchdays, auctions and finals." };
export const revalidate = 300;

const SEASON2: GalleryAlbum = {
  id: "season-2",
  title: "Season 2: under the lights",
  seasonName: "Season 2",
  photos: Array.from({ length: 19 }, (_, i) => ({ url: `/previousseason/prevseason${i + 1}.jpeg` })),
};

export default async function GalleryPage() {
  let albums: GalleryAlbum[] = [];
  try {
    await connectDB();
    const docs = await Album.find({ published: true }).sort({ createdAt: -1 }).lean();
    albums = docs.map((a) => ({ id: String(a._id), title: a.title, seasonName: a.seasonName, photos: a.photos.map((p) => ({ url: p.url, caption: p.caption })) }));
  } catch (e) {
    console.error("gallery albums unavailable", (e as Error).message);
  }
  return <GalleryView albums={[...albums, SEASON2]} />;
}
