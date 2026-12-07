import type { Metadata } from "next";
import Link from "next/link";
import { connectDB } from "@/lib/mongodb";
import Player from "@/models/Player";
import { getSeasonAndTeams } from "@/lib/public/data";
import { Crest } from "@/Components/league/MatchCard";
import TornTitle from "@/Components/ui/TornTitle";
import { CrestWatermark } from "@/Components/ui/Brand";
import { inr } from "@/lib/format";

export const metadata: Metadata = { title: "Teams", description: "The clubs of Red Star Liigassa: squads, purses and results.", alternates: { canonical: "/teams" } };
export const revalidate = 60;

export default async function TeamsPage() {
  let data: Awaited<ReturnType<typeof getSeasonAndTeams>> | null = null;
  let squads: { _id: unknown; n: number; spent: number }[] = [];
  try {
    data = await getSeasonAndTeams();
    await connectDB();
    squads = await Player.aggregate([{ $match: { status: "sold" } }, { $group: { _id: "$teamId", n: { $sum: 1 }, spent: { $sum: "$soldPrice" } } }]);
  } catch (e) {
    console.error("teams unavailable", (e as Error).message);
  }

  return (
    <section className="relative min-h-screen overflow-hidden px-4 pt-28 pb-20 md:px-6">
      <CrestWatermark className="absolute -right-32 top-32 w-[620px] rotate-12" opacity={0.04} />
      <div className="relative mx-auto max-w-7xl">
        <TornTitle eyebrow={data?.season.name ?? "Season 3"} title="The clubs" accent="Pick your side" />
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {(data?.teams ?? []).map((t) => {
            const sq = squads.find((s) => String(s._id) === t._id);
            return (
              <Link key={t._id} href={`/teams/${t.slug}`} className="group relative overflow-hidden border border-white/10 bg-ink-2 p-6 transition hover:-translate-y-1 hover:border-white/30">
                <span className="absolute inset-x-0 top-0 h-1" style={{ background: t.primaryColor }} />
                <span className="absolute -right-10 -bottom-10 h-48 w-48 rounded-full opacity-20 blur-3xl transition group-hover:opacity-50" style={{ background: t.primaryColor }} />
                <div className="relative flex items-center gap-5">
                  <div className="transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110"><Crest team={t} size={88} /></div>
                  <div className="min-w-0">
                    <p className="font-display text-2xl leading-tight tracking-wide uppercase">{t.name}</p>
                    <p className="mt-1 font-cond text-xs tracking-[0.2em] text-cream/60 uppercase">{sq?.n ?? 0} signed · {inr(sq?.spent ?? 0)} spent</p>
                  </div>
                </div>
                <p className="relative mt-5 font-cond text-xs tracking-[0.25em] text-gold uppercase">View squad →</p>
              </Link>
            );
          })}
          {!data?.teams.length && <p className="text-cream/60">Teams will be announced soon.</p>}
        </div>
      </div>
    </section>
  );
}
