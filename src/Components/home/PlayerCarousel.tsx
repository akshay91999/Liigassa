"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import AuctionCard from "@/Components/cards/AuctionCard";
import TornTitle from "@/Components/ui/TornTitle";
import type { PublicPlayer } from "@/lib/serialize";

const AUTO_MS = 5500;

/**
 * "Meet the players": the featured auction cards as a snap carousel.
 * 1 card per view on phones, 2 on tablets, 3 on desktop; arrows, dots, a counter,
 * swipe/scroll, keyboard arrows, and a gentle auto-advance that pauses while you interact.
 */
export default function PlayerCarousel({ players, total, teamName }: {
  players: PublicPlayer[];
  /** All approved players, for the "see all" tile. */
  total: number;
  teamName: (id: string | null) => string | null;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [perView, setPerView] = useState(1);
  const [paused, setPaused] = useState(false);
  const slides = players.length + 1; // + the "all players" tile
  const maxIndex = Math.max(0, slides - perView);

  const step = useCallback(() => {
    const el = track.current;
    const first = el?.children[0] as HTMLElement | undefined;
    if (!el || !first) return 0;
    const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
    return first.offsetWidth + gap;
  }, []);

  const go = useCallback((i: number) => {
    const el = track.current;
    if (!el) return;
    const target = Math.max(0, Math.min(i, maxIndex));
    el.scrollTo({ left: target * step(), behavior: "smooth" });
  }, [maxIndex, step]);

  // Keep index / cards-per-view in sync with scrolling and resizing.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const sync = () => {
      const s = step();
      if (!s) return;
      setPerView(Math.max(1, Math.round(el.clientWidth / s)));
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
      setIndex(atEnd ? Math.max(0, slides - Math.max(1, Math.round(el.clientWidth / s))) : Math.round(el.scrollLeft / s));
    };
    sync();
    el.addEventListener("scroll", sync, { passive: true });
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => { el.removeEventListener("scroll", sync); ro.disconnect(); };
  }, [slides, step]);

  // Auto-advance (skipped for reduced motion, while hovered/focused, or when the tab is hidden).
  useEffect(() => {
    if (paused || maxIndex === 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => {
      if (document.hidden) return;
      go(index >= maxIndex ? 0 : index + 1);
    }, AUTO_MS);
    return () => window.clearInterval(t);
  }, [paused, index, maxIndex, go]);

  const pages = maxIndex + 1;
  const shownFrom = Math.min(index + 1, players.length);
  const shownTo = Math.min(index + perView, players.length);

  const arrow = "grid h-11 w-11 place-items-center border border-white/15 bg-ink-2 text-cream transition hover:border-gold hover:text-gold disabled:pointer-events-none disabled:opacity-30";

  return (
    <section
      className="relative overflow-hidden py-12"
      aria-roledescription="carousel"
      aria-label="Featured players"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
    >
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <TornTitle eyebrow="The pool" title="Meet the players" />
          <div className="flex items-center gap-3">
            <p className="hidden font-cond text-sm tracking-[0.2em] text-cream/60 uppercase sm:block" aria-live="polite">
              {shownFrom === shownTo ? shownFrom : `${shownFrom}–${shownTo}`} <span className="text-cream/35">of</span> {players.length}
            </p>
            <button type="button" className={arrow} onClick={() => go(index - 1)} disabled={index <= 0} aria-label="Previous players"><ChevronLeft size={20} /></button>
            <button type="button" className={arrow} onClick={() => go(index + 1)} disabled={index >= maxIndex} aria-label="Next players"><ChevronRight size={20} /></button>
          </div>
        </div>

        <div
          ref={track}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") { e.preventDefault(); go(index + 1); }
            if (e.key === "ArrowLeft") { e.preventDefault(); go(index - 1); }
          }}
          className="no-scrollbar mt-8 grid snap-x snap-mandatory auto-cols-[100%] grid-flow-col gap-5 overflow-x-auto overscroll-x-contain pt-2 pb-3 outline-none focus-visible:ring-1 focus-visible:ring-gold/60 sm:auto-cols-[calc((100%-1.25rem)/2)] xl:auto-cols-[calc((100%-2.5rem)/3)]"
        >
          {players.map((p, i) => (
            <motion.div
              key={p._id}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: Math.min(i, 3) * 0.07 }}
              whileHover={{ y: -6 }}
              className="snap-start"
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${players.length}: ${p.fullname}`}
            >
              <Link href={`/players/${p._id}`} className="block" aria-label={`Open ${p.fullname}'s profile`}>
                <AuctionCard player={p} state={p.status === "sold" ? "sold" : "approved"} soldTo={teamName(p.teamId)} animate={false} photo="thumb" priority={i < 3} />
              </Link>
            </motion.div>
          ))}

          {/* closing tile: jump to the full pool */}
          <Link
            href="/players"
            className="group crumple relative flex aspect-video snap-start flex-col items-center justify-center gap-3 overflow-hidden border border-dashed border-gold/40 bg-ink-2 text-center transition hover:border-gold"
          >
            <span className="font-cond text-xs tracking-[0.35em] text-gold uppercase">★ ★ ★ The full pool</span>
            <span className="font-dirt text-5xl text-cream md:text-6xl">{total}</span>
            <span className="font-cond text-sm tracking-[0.25em] text-cream/70 uppercase">approved players</span>
            <span className="mt-2 inline-flex items-center gap-2 bg-crimson px-5 py-2 font-cond text-sm tracking-[0.2em] text-cream uppercase transition group-hover:gap-3">
              See all players <ArrowRight size={15} />
            </span>
          </Link>
        </div>

        {pages > 1 && (
          <div className="mt-5 flex items-center justify-center gap-2" role="tablist" aria-label="Choose slide">
            {Array.from({ length: pages }, (_, i) => (
              <button
                key={i}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`Go to slide ${i + 1}`}
                onClick={() => go(i)}
                className={`h-1.5 transition-all ${i === index ? "w-8 bg-gold" : "w-3 bg-white/20 hover:bg-white/40"}`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
