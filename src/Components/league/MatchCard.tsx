import Image from "next/image";
import Link from "next/link";
import type { PublicMatch, PublicTeam } from "@/lib/public/data";
import { matchLabel } from "@/lib/league";

export function Crest({ team, size = 36 }: { team?: Pick<PublicTeam, "crest" | "name">; size?: number }) {
  if (!team) return <span className="inline-block rounded-full bg-white/10" style={{ width: size, height: size }} />;
  return <Image src={team.crest} alt={team.name} width={size} height={size} className="object-contain" style={{ width: size, height: size }} unoptimized={team.crest.startsWith("http")} />;
}

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export default function MatchCard({ match, teams, compact = false, label }: { match: PublicMatch; teams: Record<string, PublicTeam>; compact?: boolean; label?: string }) {
  const h = teams[match.homeTeamId];
  const a = teams[match.awayTeamId];
  const live = match.status === "live" || match.status === "ht";
  const played = match.status === "ft" || live;
  return (
    <Link href={`/matches/${match._id}`} className="group relative block border border-white/10 bg-ink-2 p-4 transition hover:border-gold/60">
      {live && <span className="absolute top-2 right-2 inline-flex items-center gap-1.5 bg-crimson px-2 py-0.5 font-cond text-[10px] tracking-[0.2em] text-white"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />{match.status === "ht" ? "HALF TIME" : "LIVE"}</span>}
      <p className="font-cond text-[10px] tracking-[0.25em] text-cream/50 uppercase">
        {label ?? matchLabel(match)}
        {!compact && match.venue ? ` · ${match.venue}` : ""}
      </p>
      <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="flex min-w-0 items-center gap-2"><Crest team={h} size={compact ? 28 : 36} /><span className="truncate font-cond text-sm tracking-wide uppercase">{h?.name ?? "TBD"}</span></div>
        <div className="text-center">
          {played ? (
            <span className={`font-display text-2xl tabular-nums ${live ? "text-crimson" : "text-gold"}`}>{match.homeScore} – {match.awayScore}</span>
          ) : (
            <span className="font-display text-sm text-cream/70">VS</span>
          )}
        </div>
        <div className="flex min-w-0 items-center justify-end gap-2"><span className="truncate text-right font-cond text-sm tracking-wide uppercase">{a?.name ?? "TBD"}</span><Crest team={a} size={compact ? 28 : 36} /></div>
      </div>
      <p className="mt-2 text-center text-xs text-cream/50">{match.status === "ft" ? "Full time" : match.status === "postponed" ? "Postponed" : fmt(match.kickoffAt)}</p>
    </Link>
  );
}

export function StandingsTable({ rows, teams, compact = false, qualify }: {
  rows: { teamId: string; played: number; won: number; drawn: number; lost: number; gf: number; ga: number; gd: number; points: number; form: string[] }[];
  teams: Record<string, PublicTeam>;
  compact?: boolean;
  /** Rows above this position are highlighted as qualifying. */
  qualify?: number | null;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="font-cond text-[10px] tracking-[0.2em] text-cream/50 uppercase">
          <tr>
            <th className="py-2 pr-2 text-left">#</th><th className="py-2 text-left">Team</th><th className="px-1 py-2">P</th>
            {!compact && <><th className="px-1 py-2">W</th><th className="px-1 py-2">D</th><th className="px-1 py-2">L</th><th className="px-1 py-2">GF</th><th className="px-1 py-2">GA</th></>}
            <th className="px-1 py-2">GD</th><th className="px-1 py-2 text-gold">Pts</th>{!compact && <th className="py-2 pl-2 text-left">Form</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">
          {rows.map((r, i) => {
            const t = teams[r.teamId];
            return (
              <tr key={r.teamId} className={qualify && i < qualify ? "bg-gold/10 shadow-[inset_3px_0_0_#e9b949]" : ""}>
                <td className="py-2 pr-2 font-display text-cream/60">{i + 1}</td>
                <td className="py-2"><Link href={`/teams/${t?.slug}`} className="flex items-center gap-2 hover:text-gold"><Crest team={t} size={22} /><span className="truncate font-cond tracking-wide uppercase">{t?.name}</span></Link></td>
                <td className="px-1 py-2 text-center">{r.played}</td>
                {!compact && <><td className="px-1 py-2 text-center">{r.won}</td><td className="px-1 py-2 text-center">{r.drawn}</td><td className="px-1 py-2 text-center">{r.lost}</td><td className="px-1 py-2 text-center">{r.gf}</td><td className="px-1 py-2 text-center">{r.ga}</td></>}
                <td className="px-1 py-2 text-center">{r.gd > 0 ? `+${r.gd}` : r.gd}</td>
                <td className="px-1 py-2 text-center font-display text-gold">{r.points}</td>
                {!compact && (
                  <td className="py-2 pl-2">
                    <div className="flex gap-1">
                      {r.form.map((f, j) => (
                        <span key={j} className={`grid h-5 w-5 place-items-center font-display text-[10px] ${f === "W" ? "bg-[#2fd18a] text-ink" : f === "L" ? "bg-crimson" : "bg-white/20"}`}>{f}</span>
                      ))}
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
