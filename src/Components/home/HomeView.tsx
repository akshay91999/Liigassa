"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { ArrowRight, Gavel, Trophy } from "lucide-react";
import AuctionCard from "@/Components/cards/AuctionCard";
import MatchCard, { Crest, StandingsTable } from "@/Components/league/MatchCard";
import TornTitle from "@/Components/ui/TornTitle";
import { Button, Countdown, StatTile, Floodlights } from "@/Components/ui/primitives";
import { BrushNet, CrestWatermark, DrawnArrow, Scribble } from "@/Components/ui/Brand";
import type { getHomeData } from "@/lib/public/data";

type Data = Awaited<ReturnType<typeof getHomeData>>;


function Hero({ data }: { data: Data | null }) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, 120]);
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, 0]);
  const season = data?.season;
  const target = season?.auctionAt && new Date(season.auctionAt) > new Date() ? season.auctionAt
    : season?.kickoffAt && new Date(season.kickoffAt) > new Date() ? season.kickoffAt : null;
  const auctionLive = data?.auctionStatus === "live" || data?.auctionStatus === "paused";

  return (
    <section ref={ref} className="relative min-h-[100svh] overflow-hidden bg-ink">
      {/* right: floodlit video panel */}
      <div className="absolute inset-0">
        <video autoPlay muted loop playsInline poster="/previousseason/prevseason10.jpeg" className="absolute top-1/2 left-1/2 h-auto min-h-full w-auto min-w-full -translate-x-1/2 -translate-y-1/2 rotate-270 object-cover opacity-60">
          <source src="/videos/hero-bg.mp4" type="video/mp4" />
        </video>
        <div className="absolute inset-0 bg-gradient-to-l from-transparent via-ink/50 to-ink" />
        <div className="grain absolute inset-0" />
      </div>
      <Floodlights />

      {/* left: crumpled crimson panel with torn edge */}
      <motion.div
        initial={{ x: "-100%" }}
        animate={{ x: 0 }}
        transition={{ duration: 0.9, ease: [0.7, 0, 0.2, 1] }}
        className="crumple absolute inset-y-0 left-0 w-full md:w-[58%]"
        style={{ background: "radial-gradient(120% 90% at 25% 20%, #d8283f, #6e0717)", clipPath: "polygon(0 0,100% 0,93% 14%,98% 28%,90% 42%,96% 56%,88% 70%,95% 84%,86% 100%,0 100%)" }}
      >
        <CrestWatermark className="absolute top-[18%] -left-10 w-[70%] max-w-[560px] -rotate-12" opacity={0.2} />
        <BrushNet className="absolute bottom-0 left-0 w-60" />
        <Scribble className="absolute top-20 right-[12%] w-56" color="#e9b949" />
      </motion.div>

      <motion.div style={{ y, opacity: fade }} className="relative z-10 mx-auto flex min-h-[100svh] max-w-7xl flex-col justify-center px-4 pt-28 pb-16 md:px-6">
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="font-cond text-xs tracking-[0.35em] text-gold uppercase md:text-sm">
          ★ ★ ★ &nbsp;Anthoor Football League · Since 2025 · Organised by Red Star Thaliyil
        </motion.p>
        <DrawnArrow className="absolute top-[18%] left-[46%] hidden w-20 md:block" />
        <div className="mt-5 flex flex-col items-start gap-3">
          {[
            { text: season?.name.toUpperCase() ?? "SEASON 3", cls: "grid-paper torn text-ink text-6xl md:text-8xl", d: 0.7 },
            { text: "UNDER THE", cls: "grid-paper torn-alt text-ink text-4xl md:text-6xl", d: 0.85 },
            { text: "FLOODLIGHTS", cls: "torn bg-ink text-gold text-5xl md:text-7xl", d: 1.0 },
          ].map((s) => (
            <motion.h1
              key={s.text}
              initial={{ x: -80, opacity: 0, rotate: -3 }}
              animate={{ x: 0, opacity: 1, rotate: -1 }}
              transition={{ delay: s.d, type: "spring", stiffness: 160, damping: 15 }}
              className={`px-5 py-1 font-dirt leading-none ${s.cls}`}
            >
              {s.text}
            </motion.h1>
          ))}
        </div>
        <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2 }} className="mt-6 max-w-lg font-marker text-xl text-cream md:text-2xl">
          {data?.teams.length ?? 7} teams. One trophy. Your name on a card.
        </motion.p>

        {target && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.35 }} className="mt-6">
            <p className="mb-2 font-cond text-[11px] tracking-[0.3em] text-cream/70 uppercase">{target === season?.auctionAt ? "Player auction in" : "Kick-off in"}</p>
            <Countdown to={target} />
          </motion.div>
        )}

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.45 }} className="mt-8 flex flex-wrap gap-3">
          {season?.registrationOpen !== false && <Button href="/register" variant="gold">Register as a player</Button>}
          <Button href="/auction" variant={auctionLive ? "primary" : "ghost"}>{auctionLive ? <><span className="h-2 w-2 animate-pulse-dot rounded-full bg-white" />Watch auction live</> : <>The auction <ArrowRight size={16} /></>}</Button>
        </motion.div>
      </motion.div>

      {auctionLive && (
        <Link href="/auction" className="absolute inset-x-0 bottom-0 z-20 flex items-center justify-center gap-3 bg-crimson py-3 font-display text-sm tracking-[0.25em] text-white uppercase hover:bg-[#e0213f]">
          <Gavel size={16} /> The player auction is live now. Tap to watch <ArrowRight size={16} />
        </Link>
      )}
    </section>
  );
}

function Ticker({ items }: { items: string[] }) {
  const row = [...items, ...items];
  return (
    <div className="overflow-hidden border-y-2 border-ink bg-gold py-2.5 text-ink">
      <div className="flex w-max animate-marquee gap-10 whitespace-nowrap font-display text-lg tracking-[0.2em] uppercase">
        {row.map((t, i) => <span key={i}>★ {t}</span>)}
      </div>
    </div>
  );
}

export default function HomeView({ data }: { data: Data | null }) {
  const teams = Object.fromEntries((data?.teams ?? []).map((t) => [t._id, t]));

  return (
    <>
      <Hero data={data} />
      <Ticker items={[
        data?.season.registrationOpen ? "Season 3 registrations open" : "Season 3",
        "Watch the player auction live",
        `${data?.counts.registered ?? 0} players registered`,
        ...(data?.champion ? [`${data.champion.season} champions: ${data.champion.team}`] : []),
        "Liigassa since 2025",
        "Organised by Red Star Thaliyil, est. 1978",
      ]} />

      {/* stats */}
      <section className="mx-auto max-w-7xl px-4 py-16 md:px-6">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatTile label="Players registered" value={data?.counts.registered ?? 0} />
          <StatTile label="Teams" value={data?.counts.teams ?? 7} accent="#c8102e" />
          <StatTile label="Matches played" value={data?.counts.matches ?? 0} accent="#3d8bff" />
          <StatTile label="Goals this season" value={data?.counts.goals ?? 0} accent="#2fd18a" />
        </div>
      </section>

      {/* featured cards */}
      {data && data.featured.length > 0 && (
        <section className="relative overflow-hidden py-12">
          <div className="mx-auto max-w-7xl px-4 md:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <TornTitle eyebrow="The pool" title="Meet the players" />
              <Link href="/players" className="font-cond text-sm tracking-[0.2em] text-gold uppercase hover:underline">All players →</Link>
            </div>
          </div>
          <div className="mt-8 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-4 md:px-[max(1.5rem,calc((100vw-80rem)/2+1.5rem))]">
            {data.featured.map((p, i) => (
              <motion.div
                key={p._id}
                initial={{ opacity: 0, y: 40 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.06 }}
                whileHover={{ y: -8, rotate: -0.6 }}
                className="w-[85vw] max-w-[560px] shrink-0 snap-start"
              >
                <AuctionCard player={p} state={p.status === "sold" ? "sold" : "approved"} soldTo={p.teamId ? teams[p.teamId]?.name : null} animate={false} />
              </motion.div>
            ))}
          </div>
        </section>
      )}

      {/* fixtures + table */}
      <section className="mx-auto grid max-w-7xl gap-10 px-4 py-16 md:px-6 lg:grid-cols-2">
        <div>
          <div className="flex items-end justify-between">
            <TornTitle eyebrow="Matchday" title="Fixtures" />
            <Link href="/fixtures" className="font-cond text-sm tracking-[0.2em] text-gold uppercase hover:underline">All →</Link>
          </div>
          <div className="mt-6 space-y-3">
            {(data?.upcoming.length ? data.upcoming : data?.latest ?? []).map((m) => <MatchCard key={m._id} match={m} teams={teams} />)}
            {!data?.upcoming.length && !data?.latest.length && <p className="border border-dashed border-white/15 p-6 text-center text-cream/50">Fixtures are announced after the auction.</p>}
          </div>
        </div>
        <div>
          <div className="flex items-end justify-between">
            <TornTitle eyebrow="The race" title="Table" />
            <Link href="/standings" className="font-cond text-sm tracking-[0.2em] text-gold uppercase hover:underline">Full table →</Link>
          </div>
          <div className="mt-6 border border-white/10 bg-ink-2 p-4">
            {data?.standings.length ? <StandingsTable rows={data.standings} teams={teams} compact /> : <p className="p-4 text-center text-cream/50">The table fills up after matchday 1.</p>}
          </div>
        </div>
      </section>

      {/* teams wall */}
      <section className="relative overflow-hidden bg-ink-2 py-16">
        <CrestWatermark className="absolute -right-20 top-0 w-[480px] rotate-12" opacity={0.04} />
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <TornTitle eyebrow="Season 3" title="The clubs" accent={`${data?.teams.length ?? 7} teams, one crown`} />
          <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {(data?.teams ?? []).map((t, i) => (
              <motion.div key={t._id} initial={{ opacity: 0, scale: 0.85 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ delay: i * 0.05 }}>
                <Link href={`/teams/${t.slug}`} className="group relative block overflow-hidden border border-white/10 bg-ink p-6 text-center transition hover:border-transparent">
                  <span className="absolute inset-0 origin-bottom scale-y-0 transition-transform duration-300 group-hover:scale-y-100" style={{ background: `linear-gradient(180deg, transparent, ${t.primaryColor}55)` }} />
                  <div className="relative mx-auto h-24 w-24 transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6"><Crest team={t} size={96} /></div>
                  <p className="relative mt-4 font-display tracking-wide uppercase">{t.name}</p>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* champions — only when a past season's champion has been recorded */}
      {data?.champion && (
      <section className="relative overflow-hidden">
        <div className="relative h-[70vh] min-h-[420px]">
          <Image src="/previousseason/prevseason10.jpeg" alt="Liigassa trophies under the floodlights" fill sizes="100vw" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/70 to-transparent" />
          <div className="relative mx-auto flex h-full max-w-7xl flex-col justify-center px-4 md:px-6">
            <Trophy className="text-gold" size={40} />
            <p className="mt-4 font-cond text-sm tracking-[0.35em] text-gold uppercase">{data.champion.season} champions</p>
            <h2 className="grid-paper torn mt-3 w-fit px-6 py-2 font-dirt text-5xl text-ink uppercase md:text-7xl">{data.champion.team}</h2>
            <p className="mt-6 max-w-md font-marker text-xl">Who lifts it this time?</p>
            <div className="mt-6"><Button href="/gallery" variant="ghost">Relive past seasons</Button></div>
          </div>
        </div>
      </section>
      )}

      {/* gallery teaser */}
      <section className="mx-auto max-w-7xl px-4 py-16 md:px-6">
        <div className="flex items-end justify-between">
          <TornTitle eyebrow="Memories" title="Gallery" />
          <Link href="/gallery" className="font-cond text-sm tracking-[0.2em] text-gold uppercase hover:underline">Open →</Link>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3">
          {(data?.galleryPhotos ?? [10, 3, 7, 12, 16, 5].map((n) => `/previousseason/prevseason${n}.jpeg`)).map((src, i) => (
            <motion.div key={src} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.06 }}
              className={`relative overflow-hidden ${i === 0 ? "row-span-2 aspect-[3/4] md:aspect-auto" : "aspect-[4/3]"}`}>
              <Image src={src} alt="" fill sizes="(max-width:768px) 50vw, 33vw" className="object-cover transition duration-700 hover:scale-110" unoptimized={src.startsWith("http")} />
            </motion.div>
          ))}
        </div>
      </section>

      {/* news */}
      {data && data.news.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-16 md:px-6">
          <div className="flex items-end justify-between">
            <TornTitle eyebrow="Latest" title="News" />
            <Link href="/news" className="font-cond text-sm tracking-[0.2em] text-gold uppercase hover:underline">All stories →</Link>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {data.news.map((n, i) => (
              <motion.div key={n.slug} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }}>
                <Link href={`/news/${n.slug}`} className="group block border border-white/10 bg-ink-2 transition hover:border-gold/50">
                  <div className="relative aspect-video overflow-hidden bg-ink-3">{n.cover && <Image src={n.cover} alt="" fill sizes="33vw" className="object-cover transition duration-700 group-hover:scale-110" />}</div>
                  <div className="p-4"><h3 className="font-display text-xl leading-tight uppercase">{n.title}</h3><p className="mt-1 line-clamp-2 text-sm text-cream/60">{n.excerpt}</p></div>
                </Link>
              </motion.div>
            ))}
          </div>
        </section>
      )}

      {/* sponsors */}
      {data && data.sponsors.length > 0 && (
        <section className="border-y border-white/10 bg-ink-2 py-10">
          <p className="text-center font-cond text-xs tracking-[0.35em] text-gold uppercase">★ Proudly supported by</p>
          <div className="mt-6 overflow-hidden">
            <div className="flex w-max animate-marquee items-center gap-14 px-6">
              {[...data.sponsors, ...data.sponsors].map((s, i) => {
                const logo = (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={s.logo} alt={s.name} className={`w-auto object-contain opacity-80 grayscale transition hover:opacity-100 hover:grayscale-0 ${s.tier === "title" ? "h-16" : "h-11"}`} />
                );
                return s.url ? <a key={i} href={s.url} target="_blank" rel="noopener noreferrer">{logo}</a> : <span key={i}>{logo}</span>;
              })}
            </div>
          </div>
        </section>
      )}

      {/* CTA */}
      <section className="crumple relative overflow-hidden py-20" style={{ background: "radial-gradient(120% 90% at 25% 20%, #f3c25a, #a8701a)" }}>
        <CrestWatermark className="absolute -left-10 top-0 w-[420px] -rotate-12" opacity={0.18} />
        <div className="relative mx-auto max-w-4xl px-4 text-center">
          <h2 className="grid-paper torn mx-auto w-fit px-6 py-2 font-dirt text-4xl text-ink uppercase md:text-6xl">Get on the block</h2>
          <p className="mx-auto mt-6 max-w-xl text-lg text-ink">Register, upload a photo and we&apos;ll turn it into your official auction card. Approved players go under the hammer live.</p>
          <div className="mt-8 flex justify-center gap-3">
            <Button href="/register" variant="dark">Register now</Button>
          </div>
        </div>
      </section>
    </>
  );
}
