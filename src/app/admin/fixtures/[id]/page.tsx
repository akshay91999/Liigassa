"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { AdminHeader } from "@/Components/admin/AdminShell";
import { Field, Input, Panel, Select, SmallButton } from "@/Components/admin/fields";
import { useToast } from "@/Components/ui/Toast";
import { api } from "@/lib/api-client";
import type { PublicMatch } from "@/lib/public/data";
import { matchLabel } from "@/lib/league";
import type { PublicPlayer } from "@/lib/serialize";

interface TeamLite { _id: string; name: string }
const EVENTS = [
  { type: "goal", label: "Goal" }, { type: "penalty_goal", label: "Penalty goal" }, { type: "own_goal", label: "Own goal" },
  { type: "penalty_miss", label: "Penalty miss" }, { type: "yellow", label: "Yellow card" }, { type: "red", label: "Red card" }, { type: "sub", label: "Substitution" },
];

export default function RunMatch({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const toast = useToast();
  const [m, setM] = useState<PublicMatch | null>(null);
  const [players, setPlayers] = useState<PublicPlayer[]>([]);
  const [teams, setTeams] = useState<TeamLite[]>([]);
  const [ev, setEv] = useState({ minute: "", type: "goal", teamId: "", playerId: "", assistPlayerId: "", note: "" });
  const [report, setReport] = useState("");

  const load = useCallback(async () => {
    const [d, t] = await Promise.all([api<{ match: PublicMatch; players: PublicPlayer[] }>(`/api/matches/${id}`), api<{ teams: TeamLite[] }>("/api/admin/teams")]);
    setM(d.match);
    setPlayers(d.players);
    setTeams(t.teams);
    setReport(d.match.report ?? "");
  }, [id]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads server data; state is set when the response arrives
  useEffect(() => { load().catch((e) => toast(e.message, "error")); }, [load, toast]);

  async function patch(body: Record<string, unknown>, ok?: string) {
    try {
      const r = await api<{ match: PublicMatch }>(`/api/admin/matches/${id}`, { method: "PATCH", body });
      setM(r.match);
      if (ok) toast(ok, "success");
    } catch (e) { toast((e as Error).message, "error"); }
  }

  if (!m) return <p className="text-cream/60">Loading…</p>;
  const name = (tid: string) => teams.find((t) => t._id === tid)?.name ?? "?";
  const pname = (pid: string | null) => players.find((p) => p._id === pid)?.fullname ?? "";
  const sideTeam = ev.teamId || m.homeTeamId;
  // own goals are credited to the team that benefits, but the player is from the other side
  const pickFrom = ev.type === "own_goal" ? (sideTeam === m.homeTeamId ? m.awayTeamId : m.homeTeamId) : sideTeam;
  const squad = players.filter((p) => p.teamId === pickFrom);
  const keepers = players.filter((p) => p.position === "Goalkeeper");
  const elapsed = m.status === "live" ? "" : "";

  return (
    <div>
      <Link href="/admin/fixtures" className="mb-3 inline-flex items-center gap-1 font-cond text-xs tracking-wider text-cream/60 uppercase hover:text-cream"><ArrowLeft size={14} />Fixtures</Link>
      <AdminHeader
        title={`${name(m.homeTeamId)} ${m.homeScore}–${m.awayScore} ${name(m.awayTeamId)}`}
        subtitle={`${m.status.toUpperCase()} · ${new Date(m.kickoffAt).toLocaleString("en-IN")}${elapsed}`}
        actions={<Link href={`/matches/${id}`} target="_blank" className="inline-flex items-center gap-1 border border-white/20 px-3 py-1.5 font-cond text-xs tracking-[0.15em] uppercase"><ExternalLink size={12} />Public match centre</Link>}
      />

      <div className="mb-6 flex flex-wrap gap-2 border border-white/10 bg-ink-2 p-3">
        {m.status === "scheduled" && <SmallButton tone="primary" onClick={() => patch({ status: "live" }, "Kick-off!")}>Kick off</SmallButton>}
        {m.status === "live" && <SmallButton tone="gold" onClick={() => patch({ status: "ht" })}>Half time</SmallButton>}
        {m.status === "ht" && <SmallButton tone="primary" onClick={() => patch({ status: "live" })}>Second half</SmallButton>}
        {(m.status === "live" || m.status === "ht") && <SmallButton tone="danger" onClick={() => confirm("Blow the final whistle?") && patch({ status: "ft" }, "Full time")}>Full time</SmallButton>}
        {m.status === "ft" && <SmallButton onClick={() => patch({ status: "live" })}>Reopen</SmallButton>}
        {m.status === "scheduled" && <SmallButton onClick={() => patch({ status: "postponed" })}>Postpone</SmallButton>}
        {m.status === "postponed" && <SmallButton onClick={() => patch({ status: "scheduled" })}>Reschedule</SmallButton>}
      </div>

      <div className="mb-6">
        <Panel title={`Match details · ${matchLabel(m)}`}>
          <form
            key={m.version}
            className="grid gap-3 md:grid-cols-6"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              const ko = String(fd.get("kickoffAt") || "");
              patch({
                kickoffAt: ko ? new Date(ko).toISOString() : undefined,
                venue: String(fd.get("venue") ?? ""),
                matchday: Number(fd.get("matchday")) || 1,
                stage: String(fd.get("stage")),
                round: String(fd.get("round") ?? ""),
              }, "Match details saved");
            }}
          >
            <Field label="Kick-off"><Input name="kickoffAt" type="datetime-local" defaultValue={new Date(new Date(m.kickoffAt).getTime() - new Date(m.kickoffAt).getTimezoneOffset() * 60000).toISOString().slice(0, 16)} /></Field>
            <Field label="Venue"><Input name="venue" defaultValue={m.venue ?? ""} /></Field>
            <Field label="Matchday"><Input name="matchday" type="number" min={1} defaultValue={m.matchday} /></Field>
            <Field label="Match type">
              <Select name="stage" defaultValue={m.stage}>
                {[["group", "Group match"], ["league", "League match"], ["round16", "Round of 16"], ["quarter", "Quarter-final"], ["semi", "Semi-final"], ["third", "Third place"], ["final", "Final"], ["other", "Other"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </Select>
            </Field>
            <Field label="Label" hint="Overrides the automatic name"><Input name="round" defaultValue={m.round ?? ""} placeholder="Semi-final 1" /></Field>
            <div className="flex items-end"><SmallButton type="submit" tone="primary">Save details</SmallButton></div>
          </form>
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Add event">
          <form
            className="grid grid-cols-2 gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!ev.minute) { toast("Enter the minute", "error"); return; }
              patch({ addEvent: { minute: Number(ev.minute), type: ev.type, teamId: sideTeam, playerId: ev.playerId || undefined, assistPlayerId: ev.assistPlayerId || undefined, note: ev.note || undefined } }, "Event added");
              setEv({ ...ev, minute: "", playerId: "", assistPlayerId: "", note: "" });
            }}
          >
            <Field label="Type"><Select value={ev.type} onChange={(e) => setEv({ ...ev, type: e.target.value })}>{EVENTS.map((x) => <option key={x.type} value={x.type}>{x.label}</option>)}</Select></Field>
            <Field label="Minute"><Input type="number" min={0} max={130} value={ev.minute} onChange={(e) => setEv({ ...ev, minute: e.target.value })} /></Field>
            <Field label={ev.type === "own_goal" ? "Goal credited to" : "Team"}>
              <Select value={sideTeam} onChange={(e) => setEv({ ...ev, teamId: e.target.value, playerId: "", assistPlayerId: "" })}>
                <option value={m.homeTeamId}>{name(m.homeTeamId)}</option><option value={m.awayTeamId}>{name(m.awayTeamId)}</option>
              </Select>
            </Field>
            <Field label="Player"><Select value={ev.playerId} onChange={(e) => setEv({ ...ev, playerId: e.target.value })}><option value="">—</option>{squad.map((p) => <option key={p._id} value={p._id}>{p.fullname}</option>)}</Select></Field>
            {(ev.type === "goal" || ev.type === "sub") && (
              <Field label={ev.type === "sub" ? "Player coming on" : "Assist"}><Select value={ev.assistPlayerId} onChange={(e) => setEv({ ...ev, assistPlayerId: e.target.value })}><option value="">—</option>{squad.filter((p) => p._id !== ev.playerId).map((p) => <option key={p._id} value={p._id}>{p.fullname}</option>)}</Select></Field>
            )}
            <Field label="Note"><Input value={ev.note} onChange={(e) => setEv({ ...ev, note: e.target.value })} /></Field>
            <div className="col-span-2"><SmallButton type="submit" tone="primary">Add</SmallButton></div>
          </form>
          <ol className="mt-5 divide-y divide-white/5 text-sm">
            {m.events.map((e) => (
              <li key={e._id} className="flex items-center justify-between py-2">
                <span><span className="font-display text-gold">{e.minute}&apos;</span> {e.type.replace("_", " ")} · {name(e.teamId)} · {pname(e.playerId)}{e.assistPlayerId ? ` (${pname(e.assistPlayerId)})` : ""}</span>
                <button onClick={() => patch({ removeEventId: e._id })} className="font-cond text-xs tracking-wider text-cream/50 uppercase hover:text-crimson">Remove</button>
              </li>
            ))}
          </ol>
        </Panel>

        <Panel title="Awards and report">
          <div className="grid gap-3">
            <Field label="Player of the match">
              <Select value={m.motmPlayerId ?? ""} onChange={(e) => patch({ motmPlayerId: e.target.value || null }, "Saved")}>
                <option value="">—</option>
                {players.map((p) => <option key={p._id} value={p._id}>{p.fullname} ({name(p.teamId!)})</option>)}
              </Select>
            </Field>
            <Field label="Clean sheets (goalkeepers)" hint="Hold Ctrl/Cmd to pick both keepers">
              <Select multiple value={m.cleanSheetKeepers} onChange={(e) => patch({ cleanSheetKeepers: Array.from(e.target.selectedOptions).map((o) => o.value) }, "Saved")} className="h-24">
                {keepers.map((p) => <option key={p._id} value={p._id}>{p.fullname} ({name(p.teamId!)})</option>)}
              </Select>
            </Field>
            <Field label="Match report" hint="Blank line between paragraphs">
              <textarea value={report} onChange={(e) => setReport(e.target.value)} rows={8} className="w-full border border-white/15 bg-ink px-3 py-2 text-sm outline-none focus:border-gold" />
            </Field>
            <div><SmallButton tone="primary" onClick={() => patch({ report }, "Report saved")}>Save report</SmallButton></div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
