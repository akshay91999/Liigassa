import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Types } from "mongoose";
import { connectDB } from "@/lib/mongodb";
import Player, { PUBLIC_STATUSES } from "@/models/Player";
import { Team } from "@/models/League";
import { publicPlayer } from "@/lib/serialize";
import { getLeaders } from "@/lib/public/data";
import { themeFor } from "@/lib/positions";
import { ageFromDob } from "@/lib/validation/player";
import { inr } from "@/lib/format";
import PlayerCardClient from "./PlayerCardClient";
import JsonLd from "@/Components/JsonLd";
import { LEAGUE_REF, SITE_URL, abs } from "@/lib/site";

export const revalidate = 120;

async function load(id: string) {
  if (!Types.ObjectId.isValid(id)) return null;
  await connectDB();
  const p = await Player.findOne({ _id: id, status: { $in: PUBLIC_STATUSES } }).lean();
  if (!p) return null;
  const team = p.teamId ? await Team.findById(p.teamId).select("name slug crest seasonId").lean() : null;
  return { p: publicPlayer(p), team, seasonId: p.seasonId ? String(p.seasonId) : null };
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const d = await load(id).catch(() => null);
  if (!d) return {};
  const t = themeFor(d.p.position);
  const title = `${d.p.fullname} · ${t.label}`;
  const description = d.team ? `${d.p.fullname} signed for ${d.team.name} for ${inr(d.p.soldPrice)} in the Liigassa auction.` : `${d.p.fullname}, ${t.label} from ${d.p.place}, in the Red Star Liigassa auction pool.`;
  return { title, description, alternates: { canonical: `/players/${id}` }, openGraph: { type: "profile", title, description, url: `/players/${id}`, images: [`/api/og/player/${id}`] }, twitter: { card: "summary_large_image", images: [`/api/og/player/${id}`] } };
}

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = await load(id);
  if (!d) notFound();
  const { p, team } = d;
  let stats = { goals: 0, assists: 0, cleanSheets: 0, motm: 0 };
  if (d.seasonId) {
    try {
      const { boards } = await getLeaders(d.seasonId, 1000);
      const get = (k: keyof typeof boards) => boards[k].find((x) => x.id === p._id)?.value ?? 0;
      stats = { goals: get("goals"), assists: get("assists"), cleanSheets: get("cleanSheets"), motm: get("motm") };
    } catch { /* stats optional */ }
  }
  const t = themeFor(p.position);

  const ld = {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": `${SITE_URL}/players/${p._id}#person`,
    name: p.fullname,
    url: `${SITE_URL}/players/${p._id}`,
    image: p.image && !p.image.startsWith("data:") ? abs(p.image) : undefined,
    jobTitle: `Football ${t.label.toLowerCase()}`,
    homeLocation: { "@type": "Place", name: p.place },
    identifier: p.regNo ?? undefined,
    memberOf: team ? { "@type": "SportsTeam", name: team.name, url: `${SITE_URL}/teams/${team.slug}`, sport: "Football", memberOf: LEAGUE_REF } : LEAGUE_REF,
  };

  return (
    <section className="min-h-screen px-4 pt-28 pb-20 md:px-6">
      <JsonLd data={ld} />
      <div className="mx-auto max-w-5xl">
        <Link href="/players" className="font-cond text-xs tracking-[0.3em] text-gold uppercase">← All players</Link>
        <div className="mt-4"><PlayerCardClient player={p} soldTo={team?.name ?? null} /></div>
        <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
          {[["Age", ageFromDob(p.dob) ?? "—"], ["Place", p.place], ["Foot", p.foot ?? "—"], [p.status === "sold" ? "Sold for" : "Base price", inr(p.status === "sold" ? p.soldPrice : p.basePrice)]].map(([k, v]) => (
            <div key={String(k)} className="border border-white/10 bg-ink-2 p-4"><p className="font-cond text-[11px] tracking-[0.25em] text-muted uppercase">{k}</p><p className="mt-1 font-display text-2xl uppercase">{v}</p></div>
          ))}
        </div>
        <h2 className="mt-10 mb-3 font-cond text-sm tracking-[0.3em] uppercase" style={{ color: t.accent }}>★ Season stats</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[["Goals", stats.goals], ["Assists", stats.assists], ["Clean sheets", stats.cleanSheets], ["Player of the match", stats.motm]].map(([k, v]) => (
            <div key={String(k)} className="relative border border-white/10 bg-ink-2 p-4"><span className="absolute inset-x-0 top-0 h-[3px]" style={{ background: t.accent }} /><p className="font-cond text-[11px] tracking-[0.25em] text-muted uppercase">{k}</p><p className="mt-1 font-display text-4xl">{v}</p></div>
          ))}
        </div>
        {team && <p className="mt-8 text-cream/70">Plays for <Link href={`/teams/${team.slug}`} className="text-gold underline">{team.name}</Link>.</p>}
      </div>
    </section>
  );
}
