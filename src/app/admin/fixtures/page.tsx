"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { AdminHeader } from "@/Components/admin/AdminShell";
import { Field, Input, Panel, Select, SmallButton } from "@/Components/admin/fields";
import { Badge } from "@/Components/ui/primitives";
import { useToast } from "@/Components/ui/Toast";
import { api } from "@/lib/api-client";
import type { PublicMatch } from "@/lib/public/data";

interface TeamLite { _id: string; name: string }
const STATUS_COLOR: Record<string, string> = { scheduled: "#a8a29a", live: "#c8102e", ht: "#e9b949", ft: "#2fd18a", postponed: "#888" };

export default function AdminFixtures() {
  const toast = useToast();
  const [matches, setMatches] = useState<PublicMatch[]>([]);
  const [teams, setTeams] = useState<TeamLite[]>([]);
  const [gen, setGen] = useState({ startDate: "", times: "19:00,20:30", daysBetween: 1, doubleRound: false, venue: "", replace: false });
  const [one, setOne] = useState({ homeTeamId: "", awayTeamId: "", kickoffAt: "", venue: "", matchday: 1, stage: "league" });

  const load = useCallback(async () => {
    const [m, t] = await Promise.all([api<{ matches: PublicMatch[] }>("/api/admin/matches"), api<{ teams: TeamLite[] }>("/api/admin/teams")]);
    setMatches(m.matches);
    setTeams(t.teams);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads server data; state is set when the response arrives
  useEffect(() => { load().catch((e) => toast(e.message, "error")); }, [load, toast]);
  const name = (id: string) => teams.find((t) => t._id === id)?.name ?? "?";

  async function generate(e: FormEvent) {
    e.preventDefault();
    try {
      const r = await api<{ created: number }>("/api/admin/matches", {
        body: { mode: "generate", startDate: gen.startDate, kickoffTimes: gen.times.split(",").map((s) => s.trim()).filter(Boolean), daysBetween: gen.daysBetween, doubleRound: gen.doubleRound, venue: gen.venue || undefined, replace: gen.replace },
      });
      toast(`${r.created} fixtures created`, "success");
      load();
    } catch (err) { toast((err as Error).message, "error"); }
  }

  async function create(e: FormEvent) {
    e.preventDefault();
    try {
      await api("/api/admin/matches", { body: { mode: "single", ...one, kickoffAt: new Date(one.kickoffAt).toISOString(), venue: one.venue || undefined } });
      toast("Match added", "success");
      load();
    } catch (err) { toast((err as Error).message, "error"); }
  }

  async function remove(m: PublicMatch) {
    if (!confirm(`Delete ${name(m.homeTeamId)} v ${name(m.awayTeamId)}?`)) return;
    try { await api(`/api/admin/matches/${m._id}`, { method: "DELETE" }); load(); } catch (err) { toast((err as Error).message, "error"); }
  }

  return (
    <div>
      <AdminHeader title="Fixtures and results" subtitle="Generate the league schedule, add knockout matches, and run live scores" />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Generate league fixtures (round robin)">
          <form onSubmit={generate} className="grid grid-cols-2 gap-3">
            <Field label="First match date"><Input type="date" required value={gen.startDate} onChange={(e) => setGen({ ...gen, startDate: e.target.value })} /></Field>
            <Field label="Kick-off times (IST)" hint="Comma separated. Games per evening."><Input value={gen.times} onChange={(e) => setGen({ ...gen, times: e.target.value })} /></Field>
            <Field label="Days between match nights"><Input type="number" min={1} max={14} value={gen.daysBetween} onChange={(e) => setGen({ ...gen, daysBetween: +e.target.value })} /></Field>
            <Field label="Venue"><Input value={gen.venue} onChange={(e) => setGen({ ...gen, venue: e.target.value })} placeholder="Thaliyil ground" /></Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={gen.doubleRound} onChange={(e) => setGen({ ...gen, doubleRound: e.target.checked })} />Home and away (double round)</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={gen.replace} onChange={(e) => setGen({ ...gen, replace: e.target.checked })} />Replace existing league fixtures</label>
            <div className="col-span-2"><SmallButton type="submit" tone="primary">Generate</SmallButton></div>
          </form>
        </Panel>
        <Panel title="Add a single match (semi-final, final, friendly)">
          <form onSubmit={create} className="grid grid-cols-2 gap-3">
            <Field label="Home"><Select required value={one.homeTeamId} onChange={(e) => setOne({ ...one, homeTeamId: e.target.value })}><option value="">Choose</option>{teams.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}</Select></Field>
            <Field label="Away"><Select required value={one.awayTeamId} onChange={(e) => setOne({ ...one, awayTeamId: e.target.value })}><option value="">Choose</option>{teams.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}</Select></Field>
            <Field label="Kick-off"><Input type="datetime-local" required value={one.kickoffAt} onChange={(e) => setOne({ ...one, kickoffAt: e.target.value })} /></Field>
            <Field label="Stage"><Select value={one.stage} onChange={(e) => setOne({ ...one, stage: e.target.value })}><option value="league">League</option><option value="semi">Semi-final</option><option value="final">Final</option><option value="other">Other</option></Select></Field>
            <Field label="Matchday"><Input type="number" min={1} value={one.matchday} onChange={(e) => setOne({ ...one, matchday: +e.target.value })} /></Field>
            <Field label="Venue"><Input value={one.venue} onChange={(e) => setOne({ ...one, venue: e.target.value })} /></Field>
            <div className="col-span-2"><SmallButton type="submit" tone="primary">Add match</SmallButton></div>
          </form>
        </Panel>
      </div>

      <div className="mt-6 overflow-x-auto border border-white/10">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-ink-2 font-cond text-[11px] tracking-[0.2em] text-muted uppercase">
            <tr><th className="p-3 text-left">When</th><th className="p-3 text-left">Stage</th><th className="p-3 text-left">Match</th><th className="p-3">Score</th><th className="p-3 text-left">Status</th><th className="p-3" /></tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {matches.map((m) => (
              <tr key={m._id}>
                <td className="p-3 whitespace-nowrap text-cream/70">{new Date(m.kickoffAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</td>
                <td className="p-3">{m.stage === "league" ? `MD ${m.matchday}` : m.stage}</td>
                <td className="p-3">{name(m.homeTeamId)} <span className="text-cream/40">v</span> {name(m.awayTeamId)}</td>
                <td className="p-3 text-center font-display text-gold">{m.status === "scheduled" ? "–" : `${m.homeScore}-${m.awayScore}`}</td>
                <td className="p-3"><Badge color={STATUS_COLOR[m.status]}>{m.status}</Badge></td>
                <td className="p-3 text-right whitespace-nowrap">
                  <Link href={`/admin/fixtures/${m._id}`} className="mr-3 font-cond text-xs tracking-wider text-gold uppercase hover:underline">Run match</Link>
                  {m.status === "scheduled" && <button onClick={() => remove(m)} className="font-cond text-xs tracking-wider text-cream/50 uppercase hover:text-crimson">Delete</button>}
                </td>
              </tr>
            ))}
            {matches.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-cream/50">No fixtures yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
