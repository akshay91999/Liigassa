import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connectDB } from "@/lib/mongodb";
import { News } from "@/models/Content";
import JsonLd from "@/Components/JsonLd";
import { LEAGUE_REF, SITE_URL, abs } from "@/lib/site";

export const revalidate = 300;

async function load(slug: string) {
  await connectDB();
  return News.findOne({ slug, published: true }).lean();
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await load((await params).slug).catch(() => null);
  if (!p) return {};
  return {
    title: p.title,
    description: p.excerpt,
    alternates: { canonical: `/news/${p.slug}` },
    openGraph: { type: "article", title: p.title, description: p.excerpt, url: `/news/${p.slug}`, publishedTime: p.publishedAt?.toISOString(), images: p.cover ? [p.cover] : undefined },
  };
}

export default async function NewsPost({ params }: { params: Promise<{ slug: string }> }) {
  const p = await load((await params).slug);
  if (!p) notFound();
  const blocks = p.body.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  const ld = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: p.title,
    description: p.excerpt,
    image: p.cover ? [abs(p.cover)] : [abs("/opengraph-image")],
    datePublished: p.publishedAt?.toISOString(),
    dateModified: (p as { updatedAt?: Date }).updatedAt?.toISOString() ?? p.publishedAt?.toISOString(),
    author: { "@type": "Person", name: p.authorName || "Red Star Liigassa" },
    publisher: LEAGUE_REF,
    mainEntityOfPage: `${SITE_URL}/news/${p.slug}`,
  };
  return (
    <article className="min-h-screen pb-20">
      <JsonLd data={ld} />
      <header className="relative h-[60vh] min-h-[360px] overflow-hidden">
        {p.cover ? <Image src={p.cover} alt="" fill priority sizes="100vw" className="object-cover" /> : <div className="crumple absolute inset-0 bg-crimson-deep" />}
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/50 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 mx-auto max-w-3xl px-4 pb-10">
          <Link href="/news" className="font-cond text-xs tracking-[0.3em] text-gold uppercase">← News</Link>
          <h1 className="mt-3 font-display text-4xl leading-tight uppercase md:text-6xl">{p.title}</h1>
          <p className="mt-2 font-cond text-sm tracking-wider text-cream/60 uppercase">{p.publishedAt ? new Date(p.publishedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : ""}</p>
        </div>
      </header>
      <div className="mx-auto max-w-3xl px-4 pt-10">
        {p.excerpt && <p className="border-l-4 border-crimson pl-4 text-xl text-cream/90">{p.excerpt}</p>}
        <div className="mt-8 space-y-5 text-lg leading-relaxed text-cream/80">
          {blocks.map((b, i) => (b.startsWith("## ") ? <h2 key={i} className="pt-4 font-display text-2xl text-cream uppercase">{b.slice(3)}</h2> : <p key={i} className="whitespace-pre-line">{b}</p>))}
        </div>
      </div>
    </article>
  );
}
