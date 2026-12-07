import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connectDB } from "@/lib/mongodb";
import { News } from "@/models/Content";
import TornTitle from "@/Components/ui/TornTitle";

export const metadata: Metadata = { title: "News", description: "Match reports, auction recaps and announcements from Red Star Liigassa.", alternates: { canonical: "/news" } };
export const revalidate = 120;

export default async function NewsPage() {
  let posts: { slug: string; title: string; excerpt: string; cover?: string; publishedAt?: Date }[] = [];
  try {
    await connectDB();
    posts = await News.find({ published: true }).sort({ publishedAt: -1 }).select("slug title excerpt cover publishedAt").lean();
  } catch (e) {
    console.error("news unavailable", (e as Error).message);
  }
  const [lead, ...rest] = posts;
  return (
    <section className="min-h-screen px-4 pt-28 pb-20 md:px-6">
      <div className="mx-auto max-w-6xl">
        <TornTitle eyebrow="From the touchline" title="News" />
        {!lead && <p className="mt-12 border border-dashed border-white/15 p-10 text-center text-cream/50">No stories yet. Check back after matchday.</p>}
        {lead && (
          <Link href={`/news/${lead.slug}`} className="group relative mt-10 block overflow-hidden border border-white/10">
            <div className="relative aspect-[21/9] bg-ink-2">
              {lead.cover && <Image src={lead.cover} alt="" fill sizes="100vw" className="object-cover transition duration-700 group-hover:scale-105" />}
              <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-transparent" />
            </div>
            <div className="absolute bottom-0 p-6">
              <p className="font-cond text-xs tracking-[0.3em] text-gold uppercase">{lead.publishedAt ? new Date(lead.publishedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long" }) : ""}</p>
              <h2 className="mt-2 max-w-3xl font-display text-3xl leading-tight uppercase md:text-5xl">{lead.title}</h2>
              <p className="mt-2 max-w-2xl text-cream/70">{lead.excerpt}</p>
            </div>
          </Link>
        )}
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {rest.map((p) => (
            <Link key={p.slug} href={`/news/${p.slug}`} className="group border border-white/10 bg-ink-2 transition hover:border-gold/50">
              <div className="relative aspect-video overflow-hidden bg-ink-3">{p.cover && <Image src={p.cover} alt="" fill sizes="33vw" className="object-cover transition duration-700 group-hover:scale-110" />}</div>
              <div className="p-4">
                <p className="font-cond text-[11px] tracking-[0.25em] text-gold uppercase">{p.publishedAt ? new Date(p.publishedAt).toLocaleDateString("en-IN") : ""}</p>
                <h3 className="mt-1 font-display text-xl leading-tight uppercase">{p.title}</h3>
                <p className="mt-1 line-clamp-2 text-sm text-cream/60">{p.excerpt}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
