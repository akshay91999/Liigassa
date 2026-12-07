/* eslint-disable @next/next/no-img-element -- sponsor logos come from any host and are small */
import { cld } from "@/lib/img";

interface Sponsor { name: string; logo: string; url: string | null; tier: string }

const TIER_RANK: Record<string, number> = { title: 0, gold: 1, silver: 2, partner: 3 };
const TIER_LABEL: Record<string, string> = { title: "Title sponsor", gold: "Gold sponsor", silver: "Silver sponsor", partner: "Partner" };
/** Up to this many sponsors sit centred and still; more than that scroll past as a marquee. */
const STATIC_MAX = 6;

function Tile({ s }: { s: Sponsor }) {
  const big = s.tier === "title";
  const body = (
    <figure className="group flex w-40 flex-col items-center gap-3 md:w-44">
      <div className={`relative w-full overflow-hidden border bg-cream/[0.97] shadow-[0_8px_24px_-12px_rgb(0_0_0/0.8)] transition group-hover:-translate-y-1 ${big ? "h-28 border-gold" : "h-24 border-white/10"}`}>
        <img src={cld(s.logo, 360)} alt={s.name} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-contain p-2.5" />
      </div>
      <figcaption className="text-center leading-tight">
        <span className="block font-cond text-sm tracking-[0.12em] text-cream uppercase">{s.name}</span>
        <span className={`mt-0.5 block font-cond text-[10px] tracking-[0.25em] uppercase ${big ? "text-gold" : "text-cream/45"}`}>{TIER_LABEL[s.tier] ?? "Partner"}</span>
      </figcaption>
    </figure>
  );
  return s.url
    ? <a href={s.url} target="_blank" rel="noopener noreferrer" className="shrink-0" aria-label={`${s.name} (opens their website)`}>{body}</a>
    : <div className="shrink-0">{body}</div>;
}

/** "Proudly supported by": centred tiles for a handful of sponsors, a slow marquee for many. */
export default function SponsorStrip({ sponsors }: { sponsors: Sponsor[] }) {
  const list = [...sponsors].sort((a, b) => (TIER_RANK[a.tier] ?? 9) - (TIER_RANK[b.tier] ?? 9));
  const scrolling = list.length > STATIC_MAX;
  return (
    <section className="border-y border-white/10 bg-ink-2 py-12" aria-label="Sponsors">
      <p className="text-center font-cond text-xs tracking-[0.35em] text-gold uppercase">★ Proudly supported by ★</p>
      {scrolling ? (
        <div className="group mt-8 overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_8%,#000_92%,transparent)]">
          <div className="flex w-max animate-marquee items-start gap-10 px-5 group-hover:[animation-play-state:paused]">
            {[...list, ...list].map((s, i) => (
              <div key={i} aria-hidden={i >= list.length || undefined}><Tile s={s} /></div>
            ))}
          </div>
        </div>
      ) : (
        <div className="mx-auto mt-8 flex max-w-6xl flex-wrap items-start justify-center gap-x-10 gap-y-8 px-4">
          {list.map((s, i) => <Tile key={i} s={s} />)}
        </div>
      )}
    </section>
  );
}
