"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { AdminHeader } from "@/Components/admin/AdminShell";
import { Checkbox, DateTimePicker, Field, Input, Panel, Select, SmallButton, Textarea } from "@/Components/admin/fields";
import { isoToLocalInput, localInputToIso, useDialog } from "@/Components/ui/form";
import { AdminSkeleton, Skel } from "@/Components/ui/Loaders";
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

const KIND_OPTIONS = [["group", "Group match"], ["league", "League match"], ["round16", "Round of 16"], ["quarter", "Quarter-final"], ["semi", "Semi-final"], ["third", "Third place"], ["final", "Final"], ["other", "Other"]].map(([value, label]) => ({ value, label }));

function MatchDetails({ m, onSave }: { m: PublicMatch; onSave: (body: Record<string, unknown>) => void }) {
  const [d, setD] = useState({ kickoffAt: isoToLocalInput(m.kickoffAt), venue: m.venue ?? "", matchday: m.matchday, stage: m.stage, round: m.round ?? "" });
  return (
    <form
      className="grid gap-3 md:grid-cols-6"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ kickoffAt: localInputToIso(d.kickoffAt) ?? undefined, venue: d.venue, matchday: Number(d.matchday) || 1, stage: d.stage, round: d.round });
      }}
    >
      <Field label="Kick-off"><DateTimePicker value={d.kickoffAt} onChange={(v) => setD({ ...d, kickoffAt: v })} /></Field>
      <Field label="Venue"><Input value={d.venue} onChange={(e) => setD({ ...d, venue: e.target.value })} /></Field>
      <Field label="Matchday"><Input type="number" min={1} value={d.matchday} onChange={(e) => setD({ ...d, matchday: Number(e.target.value) })} /></Field>
      <Field label="Match type"><Select value={d.stage} onValueChange={(v) => setD({ ...d, stage: v })} options={KIND_OPTIONS} /></Field>
      <Field label="Label" hint="Overrides the automatic name"><Input value={d.round} onChange={(e) => setD({ ...d, round: e.target.value })} placeholder="Semi-final 1" /></Field>
      <div className="flex items-end"><SmallButton type="submit" tone="primary">Save details</SmallButton></div>
    </form>
  );
}

export default function RunMatch({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const toast = useToast();
  const dialog = useDialog();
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

  if (!m) return <div><div className="mb-6"><Skel className="h-8 w-64" /><Skel className="mt-2 h-3 w-48" /></div><AdminSkeleton variant="form" /><div className="mt-6"><AdminSkeleton variant="list" /></div></div>;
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
        {(m.status === "live" || m.status === "ht") && <SmallButton tone="danger" onClick={async () => (await dialog.confirm({ title: "Blow the final whistle?", message: "The result counts toward the table and stats.", confirmLabel: "Full time" })) && patch({ status: "ft" }, "Full time")}>Full time</SmallButton>}
        {m.status === "ft" && <SmallButton onClick={() => patch({ status: "live" })}>Reopen</SmallButton>}
        {m.status === "scheduled" && <SmallButton onClick={() => patch({ status: "postponed" })}>Postpone</SmallButton>}
        {m.status === "postponed" && <SmallButton onClick={() => patch({ status: "scheduled" })}>Reschedule</SmallButton>}
      </div>

      <div className="mb-6">
        <Panel title={`Match details · ${matchLabel(m)}`}>
          <MatchDetails key={m.version} m={m} onSave={(body) => patch(body, "Match details saved")} />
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
            <Field label="Type"><Select value={ev.type} onValueChange={(v) => setEv({ ...ev, type: v })} options={EVENTS.map((x) => ({ value: x.type, label: x.label }))} /></Field>
            <Field label="Minute"><Input type="number" min={0} max={130} value={ev.minute} onChange={(e) => setEv({ ...ev, minute: e.target.value })} /></Field>
            <Field label={ev.type === "own_goal" ? "Goal credited to" : "Team"}>
              <Select value={sideTeam} onValueChange={(v) => setEv({ ...ev, teamId: v, playerId: "", assistPlayerId: "" })}
                options={[{ value: m.homeTeamId, label: name(m.homeTeamId) }, { value: m.awayTeamId, label: name(m.awayTeamId) }]} />
            </Field>
            <Field label="Player"><Select value={ev.playerId} onValueChange={(v) => setEv({ ...ev, playerId: v })} options={[{ value: "", label: "—" }, ...squad.map((p) => ({ value: p._id, label: p.fullname }))]} /></Field>
            {(ev.type === "goal" || ev.type === "sub") && (
              <Field label={ev.type === "sub" ? "Player coming on" : "Assist"}><Select value={ev.assistPlayerId} onValueChange={(v) => setEv({ ...ev, assistPlayerId: v })} options={[{ value: "", label: "—" }, ...squad.filter((p) => p._id !== ev.playerId).map((p) => ({ value: p._id, label: p.fullname }))]} /></Field>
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
              <Select value={m.motmPlayerId ?? ""} onValueChange={(v) => patch({ motmPlayerId: v || null }, "Saved")}
                options={[{ value: "", label: "—" }, ...players.map((p) => ({ value: p._id, label: `${p.fullname} (${name(p.teamId!)})` }))]} />
            </Field>
            <div>
              <p className="font-cond text-[11px] tracking-[0.25em] text-muted uppercase">Clean sheets (goalkeepers)</p>
              <div className="mt-2 space-y-2">
                {keepers.map((p) => (
                  <Checkbox key={p._id} checked={m.cleanSheetKeepers.includes(p._id)} label={`${p.fullname} (${name(p.teamId!)})`}
                    onCheckedChange={(on) => patch({ cleanSheetKeepers: on ? [...m.cleanSheetKeepers, p._id] : m.cleanSheetKeepers.filter((k) => k !== p._id) }, "Saved")} />
                ))}
                {keepers.length === 0 && <p className="text-xs text-cream/40">No goalkeepers in these squads yet.</p>}
              </div>
            </div>
            <Field label="Match report" hint="Blank line between paragraphs">
              <Textarea value={report} onChange={(e) => setReport(e.target.value)} rows={8} />
            </Field>
            <div><SmallButton tone="primary" onClick={() => patch({ report }, "Report saved")}>Save report</SmallButton></div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
