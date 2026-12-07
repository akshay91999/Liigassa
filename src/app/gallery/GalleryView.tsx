"use client";

import { cld } from "@/lib/img";
import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import TornTitle from "@/Components/ui/TornTitle";

export interface GalleryAlbum {
  id: string;
  title: string;
  seasonName: string;
  photos: { url: string; caption?: string }[];
}

export default function GalleryView({ albums }: { albums: GalleryAlbum[] }) {
  const [active, setActive] = useState(albums[0]?.id);
  const album = albums.find((a) => a.id === active) ?? albums[0];
  const [idx, setIdx] = useState<number | null>(null);

  const step = useCallback((d: number) => setIdx((i) => (i == null ? i : (i + d + album.photos.length) % album.photos.length)), [album]);
  useEffect(() => {
    if (idx == null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIdx(null);
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [idx, step]);

  const remote = (u: string) => u.startsWith("http");
  // Uploaded photos: ask Cloudinary for a right-sized copy instead of the multi-MB original.
  const grid = (u: string) => (remote(u) ? cld(u, 800) : u);
  const full = (u: string) => (remote(u) ? cld(u, 2000) : u);
  const [shown, setShown] = useState({ album: "", n: 24 });
  const limit = shown.album === album?.id ? shown.n : 24;

  return (
    <section className="min-h-screen px-4 pt-28 pb-20 md:px-6">
      <div className="mx-auto max-w-7xl">
        <TornTitle eyebrow="Memories" title="Gallery" accent={album?.title} />

        {albums.length > 1 && (
          <div className="mt-8 flex flex-wrap gap-2">
            {albums.map((a) => (
              <button key={a.id} onClick={() => setActive(a.id)} className={`px-4 py-2 font-cond text-sm tracking-[0.2em] uppercase ${a.id === album.id ? "bg-crimson text-white" : "bg-ink-2 text-cream/70"}`}>
                {a.title} <span className="opacity-60">· {a.photos.length}</span>
              </button>
            ))}
          </div>
        )}

        <div className="mt-8 columns-2 gap-3 md:columns-3 xl:columns-4 [&>*]:mb-3">
          {album?.photos.slice(0, limit).map((p, i) => (
            <motion.button
              key={p.url}
              initial={{ opacity: 0, y: 30, rotate: i % 2 ? 1.5 : -1.5 }}
              whileInView={{ opacity: 1, y: 0, rotate: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ delay: (i % 8) * 0.04 }}
              onClick={() => setIdx(i)}
              className="group relative block w-full overflow-hidden break-inside-avoid"
            >
              <Image src={grid(p.url)} alt={p.caption ?? `${album.title} photo ${i + 1}`} width={600} height={450} sizes="(max-width:768px) 50vw, 25vw" className="h-auto w-full transition duration-700 group-hover:scale-110" unoptimized={remote(p.url)} />
              <span className="absolute inset-0 bg-gradient-to-t from-ink/70 to-transparent opacity-0 transition group-hover:opacity-100" />
              {p.caption && <span className="absolute bottom-2 left-2 font-cond text-xs tracking-wider text-cream opacity-0 transition group-hover:opacity-100">{p.caption}</span>}
            </motion.button>
          ))}
        </div>
        {album && album.photos.length > limit && (
          <div className="mt-8 flex justify-center">
            <button onClick={() => setShown({ album: album.id, n: limit + 24 })} className="border border-white/20 bg-ink-2 px-6 py-3 font-cond text-sm tracking-[0.2em] uppercase transition hover:border-gold">
              Show more photos ({album.photos.length - limit} left)
            </button>
          </div>
        )}
      </div>

      <AnimatePresence>
        {idx != null && album && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/95 p-4" onClick={() => setIdx(null)} role="dialog" aria-modal aria-label="Photo viewer">
            <button className="absolute top-5 right-5 text-cream hover:text-crimson" onClick={() => setIdx(null)} aria-label="Close"><X size={30} /></button>
            <button className="absolute left-3 p-2 text-cream hover:text-gold" onClick={(e) => { e.stopPropagation(); step(-1); }} aria-label="Previous photo"><ChevronLeft size={36} /></button>
            <button className="absolute right-3 p-2 text-cream hover:text-gold" onClick={(e) => { e.stopPropagation(); step(1); }} aria-label="Next photo"><ChevronRight size={36} /></button>
            <motion.div key={idx} initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="relative h-[80vh] w-full max-w-6xl" onClick={(e) => e.stopPropagation()}>
              <Image src={full(album.photos[idx].url)} alt={album.photos[idx].caption ?? ""} fill sizes="100vw" className="object-contain" unoptimized={remote(album.photos[idx].url)} />
            </motion.div>
            <p className="absolute bottom-4 font-cond text-xs tracking-[0.3em] text-cream/60 uppercase">{idx + 1} / {album.photos.length}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
