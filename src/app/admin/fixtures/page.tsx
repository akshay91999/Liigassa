"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, FileDown, Shuffle, Trash2, Wand2, ArrowRightLeft } from "lucide-react";
import { AdminHeader } from "@/Components/admin/AdminShell";
import { Field, Input, Panel, Select, SmallButton } from "@/Components/admin/fields";
import { Badge } from "@/Components/ui/primitives";
import { useToast } from "@/Components/ui/Toast";
import { api } from "@/lib/api-client";
import { matchLabel, splitIntoGroups, type StandingRow } from "@/lib/league";
import { shuffle } from "@/lib/auction/rules";
import { downloadFixturesPdf } from "@/lib/reports";
import type { PublicMatch } from "@/lib/public/data";

interface TeamLite { _id: string; name: string; crest: string }
interface Group { _id: string; name: string; teamIds: string[] }
interface StageT {
  _id: string; name: string; order: number; format: "groups" | "knockout"; legs: 1 | 2; qualifyPerGroup: number | null;
  groups: Group[]; tables: { group: Group; rows: StandingRow[] }[];
}

const STATUS_COLOR: Record<string, string> = { scheduled: "#a8a29a", live: "#c8102e", ht: "#e9b949", ft: "#2fd18a", postponed: "#888" };
const KINDS = [
  ["group", "Group match"], ["league", "League match"], ["round16", "Round of 16"], ["quarter", "Quarter-final"],
  ["semi", "Semi-final"], ["third", "Third place"], ["final", "Final"], ["other", "Other"],
] as const;

/* ───────────── one stage ───────────── */

function StageCard({ stage, stages, teams, matches, onChanged }: { stage: StageT; stages: StageT[]; teams: TeamLite[]; matches: PublicMatch[]; onChanged: () => void }) {
  const toast = useToast();
  const [open, setOpen] = useState(true);
  const [groups, setGroups] = useState<Group[]>(stage.groups);
  const [dirty, setDirty] = useState(false);
  const [gen, setGen] = useState({ startDate: "", times: "19:00,20:30", daysBetween: 1, venue: "", replace: false });
  const [adv, setAdv] = useState({ fromStageId: "", topN: 2, into: "spread", mode: "replace" as "replace" | "append" });
  const name = (id: string) => teams.find((t) => t._id === id)?.name ?? "?";
  const stageMatches = matches.filter((m) => m.stageId === stage._id);
  const played = stageMatches.filter((m) => m.status === "ft").length;
  const earlier = stages.filter((s) => s._id !== stage._id && s.format === "groups");

  const setG = (next: Group[]) => { setGroups(next); setDirty(true); };
  const toggleTeam = (gi: number, teamId: string) => {
    setG(groups.map((g, i) => {
      if (i === gi) return { ...g, teamIds: g.teamIds.includes(teamId) ? g.teamIds.filter((t) => t !== teamId) : [...g.teamIds, teamId] };
      return { ...g, teamIds: g.teamIds.filter((t) => t !== teamId) }; // a team lives in one group
    }));
  };

  async function call(fn: () => Promise<unknown>, ok: string) {
    try { await fn(); toast(ok, "success"); setDirty(false); onChanged(); }
    catch (e) { toast((e as Error).message, "error"); }
  }
  // New groups have no id yet; the server creates one.
  const saveGroups = () => call(() => api(`/api/admin/stages/${stage._id}`, {
    method: "PATCH",
    body: { groups: groups.map((g) => (g._id ? g : { name: g.name, teamIds: g.teamIds })) },
  }), "Groups saved");

  function randomSplit() {
    if (!confirm(`Put all ${teams.length} teams into ${groups.length} group(s) at random? This replaces the current group lists (not yet saved).`)) return;
    const dealt = splitIntoGroups(shuffle(teams.map((t) => t._id)), groups.length);
    setG(groups.map((g, i) => ({ ...g, teamIds: dealt[i] })));
  }

  function generate(e: FormEvent) {
    e.preventDefault();
    if (dirty) { toast("Save the groups first", "info"); return; }
    call(() => api(`/api/admin/stages/${stage._id}/generate`, {
      body: { startDate: gen.startDate, kickoffTimes: gen.times.split(",").map((s) => s.trim()).filter(Boolean), daysBetween: gen.daysBetween, venue: gen.venue || undefined, replace: gen.replace },
    }), "Fixtures generated");
  }

  function advance(e: FormEvent) {
    e.preventDefault();
    if (!adv.fromStageId) { toast("Choose the stage teams qualify from", "info"); return; }
    call(async () => {
      const r = await api<{ qualifiers: number; unfinishedMatches: number }>(`/api/admin/stages/${stage._id}/advance`, { body: { ...adv, topN: Number(adv.topN) } });
      if (r.unfinishedMatches) toast(`Note: ${r.unfinishedMatches} match(es) in that stage aren't finished, so the table may still change`, "info");
    }, "Qualified teams added");
  }

  return (
    <section className="border border-white/10 bg-ink-2">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 p-4">
        <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-3 text-left">
          {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          <span className="font-display text-xl tracking-wide uppercase">{stage.order}. {stage.name}</span>
          <Badge color={stage.format === "groups" ? "#3d8bff" : "#e8354f"}>{stage.format === "groups" ? `${stage.groups.length} group(s) · ${stage.legs === 2 ? "home & away" : "single round"}` : "knockout"}</Badge>
          <span className="text-xs text-cream/50">{stageMatches.length} matches · {played} played</span>
        </button>
        <div className="flex gap-2">
          <SmallButton onClick={() => { const n = prompt("Stage name", stage.name); if (n) call(() => api(`/api/admin/stages/${stage._id}`, { method: "PATCH", body: { name: n } }), "Renamed"); }}>Rename</SmallButton>
          {stage.format === "groups" && <SmallButton onClick={() => call(() => api(`/api/admin/stages/${stage._id}`, { method: "PATCH", body: { legs: stage.legs === 1 ? 2 : 1 } }), "Updated")}>{stage.legs === 1 ? "Make home & away" : "Make single round"}</SmallButton>}
          <SmallButton tone="danger" onClick={() => confirm(`Delete ${stage.name} and its unplayed matches?`) && call(() => api(`/api/admin/stages/${stage._id}`, { method: "DELETE" }), "Stage deleted")}><Trash2 size={12} className="inline" /> Delete</SmallButton>
        </div>
      </header>

      {open && (
        <div className="space-y-5 p-4">
          {/* groups */}
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <p className="mr-auto font-cond text-[11px] tracking-[0.25em] text-gold uppercase">{stage.format === "groups" ? "Groups and teams" : "Teams in this knockout stage"}</p>
              {stage.format === "groups" && <SmallButton onClick={() => setG([...groups, { _id: "", name: `Group ${"ABCDEFGHIJKLMNOP"[groups.length] ?? groups.length + 1}`, teamIds: [] }])}>Add group</SmallButton>}
              {stage.format === "groups" && <SmallButton onClick={randomSplit}><Shuffle size={12} className="inline" /> Random split</SmallButton>}
              <SmallButton tone={dirty ? "primary" : "default"} disabled={!dirty} onClick={saveGroups}>Save groups</SmallButton>
            </div>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {groups.map((g, gi) => {
                const table = stage.tables.find((t) => t.group._id === g._id)?.rows ?? [];
                return (
                  <div key={g._id || gi} className="border border-white/10 bg-ink p-3">
                    <div className="mb-2 flex items-center gap-2">
                      <Input value={g.name} onChange={(e) => setG(groups.map((x, i) => (i === gi ? { ...x, name: e.target.value } : x)))} className="!py-1 font-display uppercase" aria-label="Group name" />
                      {stage.format === "groups" && groups.length > 1 && (
                        <button aria-label={`Remove ${g.name}`} className="text-cream/40 hover:text-crimson" onClick={() => setG(groups.filter((_, i) => i !== gi))}><Trash2 size={14} /></button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {teams.map((t) => {
                        const inThis = g.teamIds.includes(t._id);
                        const elsewhere = !inThis && groups.some((x) => x.teamIds.includes(t._id));
                        return (
                          <button key={t._id} type="button" onClick={() => toggleTeam(gi, t._id)}
                            className={`px-2 py-1 text-[11px] transition ${inThis ? "bg-gold text-ink" : elsewhere ? "bg-white/5 text-cream/25 line-through" : "bg-white/5 text-cream/70 hover:bg-white/10"}`}
                            title={elsewhere ? "In another group: click to move it here" : undefined}>
                            {t.name}
                          </button>
                        );
                      })}
                    </div>
                    {stage.format === "groups" && table.some((r) => r.played) && (
                      <table className="mt-3 w-full text-xs">
                        <thead className="text-cream/40"><tr><th className="text-left">#</th><th className="text-left">Team</th><th>P</th><th>GD</th><th>Pts</th></tr></thead>
                        <tbody>{table.map((r, i) => (
                          <tr key={r.teamId} className={stage.qualifyPerGroup && i < stage.qualifyPerGroup ? "text-gold" : ""}>
                            <td>{i + 1}</td><td className="truncate">{name(r.teamId)}</td><td className="text-center">{r.played}</td><td className="text-center">{r.gd}</td><td className="text-center font-display">{r.points}</td>
                          </tr>
                        ))}</tbody>
                      </table>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* advance */}
          {earlier.length > 0 && (
            <form onSubmit={advance} className="grid items-end gap-3 border-t border-white/10 pt-4 md:grid-cols-5">
              <p className="font-cond text-[11px] tracking-[0.25em] text-gold uppercase md:col-span-5"><ArrowRightLeft size={12} className="inline" /> Add qualified teams from an earlier stage</p>
              <Field label="From stage"><Select value={adv.fromStageId} onChange={(e) => setAdv({ ...adv, fromStageId: e.target.value })}><option value="">Choose</option>{earlier.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}</Select></Field>
              <Field label="Top N of each group"><Input type="number" min={1} max={16} value={adv.topN} onChange={(e) => setAdv({ ...adv, topN: Number(e.target.value) })} /></Field>
              <Field label="Into">
                <Select value={adv.into} onChange={(e) => setAdv({ ...adv, into: e.target.value })}>
                  {groups.length > 1 && <option value="spread">Spread across all groups (A1, B1…)</option>}
                  {groups.filter((g) => g._id).map((g) => <option key={g._id} value={g._id}>{g.name}</option>)}
                </Select>
              </Field>
              <Field label="Mode"><Select value={adv.mode} onChange={(e) => setAdv({ ...adv, mode: e.target.value as "replace" | "append" })}><option value="replace">Replace teams</option><option value="append">Add to teams</option></Select></Field>
              <SmallButton type="submit" tone="gold" disabled={dirty}>Add qualifiers</SmallButton>
            </form>
          )}

          {/* generate */}
          {stage.format === "groups" && (
            <form onSubmit={generate} className="grid items-end gap-3 border-t border-white/10 pt-4 md:grid-cols-6">
              <p className="font-cond text-[11px] tracking-[0.25em] text-gold uppercase md:col-span-6"><Wand2 size={12} className="inline" /> Generate round-robin fixtures for every group</p>
              <Field label="First match night"><Input type="date" required value={gen.startDate} onChange={(e) => setGen({ ...gen, startDate: e.target.value })} /></Field>
              <Field label="Kick-off times (IST)" hint="Games per night, comma separated"><Input value={gen.times} onChange={(e) => setGen({ ...gen, times: e.target.value })} /></Field>
              <Field label="Days between nights"><Input type="number" min={1} max={14} value={gen.daysBetween} onChange={(e) => setGen({ ...gen, daysBetween: Number(e.target.value) })} /></Field>
              <Field label="Venue"><Input value={gen.venue} onChange={(e) => setGen({ ...gen, venue: e.target.value })} /></Field>
              <label className="flex items-center gap-2 pb-2 text-xs"><input type="checkbox" checked={gen.replace} onChange={(e) => setGen({ ...gen, replace: e.target.checked })} />Replace existing fixtures</label>
              <SmallButton type="submit" tone="primary">Generate</SmallButton>
            </form>
          )}
        </div>
      )}
    </section>
  );
}

/* ───────────── danger zone ───────────── */

function DeleteFixtures({ matches, stageCount, onDone }: { matches: PublicMatch[]; stageCount: number; onDone: () => void }) {
  const toast = useToast();
  const [includePlayed, setIncludePlayed] = useState(false);
  const [removeStages, setRemoveStages] = useState(false);
  const [busy, setBusy] = useState(false);
  const unplayed = matches.filter((m) => m.status === "scheduled" || m.status === "postponed").length;
  const played = matches.length - unplayed;
  const count = includePlayed ? matches.length : unplayed;
  const blocked = removeStages && played > 0 && !includePlayed;

  async function run() {
    const what = `${count} match(es)${removeStages ? ` and ${stageCount} stage(s)` : ""}`;
    let confirmText: string | undefined;
    if (includePlayed) {
      const typed = prompt(`This deletes ${what}, including ${played} played match(es) with their results, goals, cards and stats. This can't be undone.

Type DELETE to continue.`);
      if (typed !== "DELETE") { if (typed !== null) toast("Nothing deleted. You need to type DELETE exactly.", "info"); return; }
      confirmText = typed;
    } else if (!confirm(`Delete ${what}? This can't be undone.`)) return;
    setBusy(true);
    try {
      const r = await api<{ deleted: number; kept: number; stagesRemoved: number }>("/api/admin/matches", { method: "DELETE", body: { includePlayed, removeStages, confirm: confirmText } });
      toast(`Deleted ${r.deleted} match(es)${r.stagesRemoved ? ` and ${r.stagesRemoved} stage(s)` : ""}${r.kept ? `. Kept ${r.kept} played match(es)` : ""}`, "success");
      setIncludePlayed(false);
      setRemoveStages(false);
      onDone();
    } catch (e) { toast((e as Error).message, "error"); }
    finally { setBusy(false); }
  }

  return (
    <section className="mt-10 border border-crimson/50 bg-crimson/5 p-5">
      <h2 className="font-cond text-sm tracking-[0.25em] text-[#ff8a9a] uppercase"><Trash2 size={14} className="inline" /> Delete fixtures</h2>
      <p className="mt-2 text-sm text-cream/70">
        This season has <b className="text-cream">{matches.length}</b> match(es): {unplayed} not played yet, {played} started or finished.
      </p>
      <div className="mt-3 space-y-2 text-sm">
        <label className="flex items-start gap-2">
          <input type="checkbox" className="mt-1" checked={includePlayed} onChange={(e) => setIncludePlayed(e.target.checked)} />
          <span>Include played matches <span className="text-cream/50">(their results, goals, cards and player stats are deleted too)</span></span>
        </label>
        <label className="flex items-start gap-2">
          <input type="checkbox" className="mt-1" checked={removeStages} onChange={(e) => setRemoveStages(e.target.checked)} />
          <span>Also remove the {stageCount} stage(s) and their groups <span className="text-cream/50">(start the format from scratch)</span></span>
        </label>
      </div>
      {blocked && <p className="mt-2 text-xs text-[#ff8a9a]">Stages can only be removed together with played matches. Tick &quot;Include played matches&quot; too.</p>}
      <div className="mt-4">
        <SmallButton tone="danger" disabled={busy || blocked || (count === 0 && !(removeStages && stageCount))} onClick={run}>
          {busy ? "Deleting…" : `Delete ${count} match(es)${removeStages ? " and stages" : ""}`}
        </SmallButton>
      </div>
    </section>
  );
}

/* ───────────── page ───────────── */

export default function AdminFixtures() {
  const toast = useToast();
  const [stages, setStages] = useState<StageT[]>([]);
  const [matches, setMatches] = useState<PublicMatch[]>([]);
  const [teams, setTeams] = useState<TeamLite[]>([]);
  const [newStage, setNewStage] = useState({ name: "Group stage", format: "groups" as "groups" | "knockout", groupCount: 2, legs: 1 as 1 | 2, qualifyPerGroup: 2 });
  const [one, setOne] = useState({ stageId: "", groupId: "", stage: "group", round: "", homeTeamId: "", awayTeamId: "", kickoffAt: "", venue: "", matchday: 1 });
  const [filter, setFilter] = useState("");

  const load = useCallback(async () => {
    const [s, t] = await Promise.all([
      api<{ stages: StageT[]; matches: PublicMatch[] }>("/api/admin/stages"),
      api<{ teams: TeamLite[] }>("/api/admin/teams"),
    ]);
    setStages(s.stages);
    setMatches(s.matches);
    setTeams(t.teams);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads server data; state is set when the response arrives
  useEffect(() => { load().catch((e) => toast(e.message, "error")); }, [load, toast]);

  const teamName = (id: string) => teams.find((t) => t._id === id)?.name ?? "?";
  const groupName = useMemo(() => new Map(stages.flatMap((s) => s.groups.map((g) => [g._id, g.name] as const))), [stages]);
  const stageName = useMemo(() => new Map(stages.map((s) => [s._id, s.name] as const)), [stages]);
  const chosenStage = stages.find((s) => s._id === one.stageId);
  const chosenGroup = chosenStage?.groups.find((g) => g._id === one.groupId);
  const pickable = chosenGroup && chosenGroup.teamIds.length ? teams.filter((t) => chosenGroup.teamIds.includes(t._id)) : teams;

  async function addStage(e: FormEvent) {
    e.preventDefault();
    try {
      await api("/api/admin/stages", { body: { ...newStage, groupCount: newStage.format === "groups" ? newStage.groupCount : 0 } });
      toast("Stage added", "success");
      load();
    } catch (err) { toast((err as Error).message, "error"); }
  }

  async function addMatch(e: FormEvent) {
    e.preventDefault();
    try {
      await api("/api/admin/matches", {
        body: {
          mode: "single", homeTeamId: one.homeTeamId, awayTeamId: one.awayTeamId, kickoffAt: new Date(one.kickoffAt).toISOString(),
          venue: one.venue || undefined, matchday: Number(one.matchday) || 1, stage: one.stage, round: one.round || undefined,
          stageId: one.stageId || undefined, groupId: one.groupId || undefined,
        },
      });
      toast("Match added", "success");
      setOne({ ...one, homeTeamId: "", awayTeamId: "", round: "" });
      load();
    } catch (err) { toast((err as Error).message, "error"); }
  }

  async function remove(m: PublicMatch) {
    if (!confirm(`Delete ${teamName(m.homeTeamId)} v ${teamName(m.awayTeamId)}?`)) return;
    try { await api(`/api/admin/matches/${m._id}`, { method: "DELETE" }); load(); } catch (err) { toast((err as Error).message, "error"); }
  }

  const shown = matches.filter((m) => !filter || (filter === "none" ? !m.stageId : m.stageId === filter));

  return (
    <div>
      <AdminHeader
        title="Fixtures and results"
        subtitle="Build the tournament in stages: groups, super rounds, knockouts. Add any match by hand."
        actions={<SmallButton onClick={() => downloadFixturesPdf({ matches, teams, stages })}><FileDown size={12} className="inline" /> Fixtures PDF</SmallButton>}
      />

      <Panel title="Add a stage">
        <form onSubmit={addStage} className="grid items-end gap-3 md:grid-cols-6">
          <Field label="Name"><Input value={newStage.name} onChange={(e) => setNewStage({ ...newStage, name: e.target.value })} placeholder="Group stage / Super 6 / Knockout" /></Field>
          <Field label="Format">
            <Select value={newStage.format} onChange={(e) => setNewStage({ ...newStage, format: e.target.value as "groups" | "knockout" })}>
              <option value="groups">Groups (round robin + table)</option><option value="knockout">Knockout (matches added by hand)</option>
            </Select>
          </Field>
          {newStage.format === "groups" && <>
            <Field label="Number of groups"><Input type="number" min={1} max={16} value={newStage.groupCount} onChange={(e) => setNewStage({ ...newStage, groupCount: Number(e.target.value) })} /></Field>
            <Field label="Rounds"><Select value={newStage.legs} onChange={(e) => setNewStage({ ...newStage, legs: Number(e.target.value) as 1 | 2 })}><option value={1}>Single round</option><option value={2}>Home and away</option></Select></Field>
            <Field label="Teams going through per group" hint="Highlighted in tables"><Input type="number" min={0} max={16} value={newStage.qualifyPerGroup} onChange={(e) => setNewStage({ ...newStage, qualifyPerGroup: Number(e.target.value) })} /></Field>
          </>}
          <SmallButton type="submit" tone="primary">Add stage</SmallButton>
        </form>
      </Panel>

      <div className="mt-6 space-y-4">
        {stages.map((s) => <StageCard key={s._id + s.groups.map((g) => g._id + g.teamIds.join()).join()} stage={s} stages={stages} teams={teams} matches={matches} onChanged={load} />)}
        {stages.length === 0 && <p className="border border-dashed border-white/15 p-6 text-center text-sm text-cream/50">No stages yet. Add a group stage, a knockout, or both. Matches without a stage still show as a plain league.</p>}
      </div>

      <div className="mt-6">
        <Panel title="Add a match by hand">
          <form onSubmit={addMatch} className="grid gap-3 md:grid-cols-4">
            <Field label="Stage">
              <Select value={one.stageId} onChange={(e) => { const st = stages.find((s) => s._id === e.target.value); setOne({ ...one, stageId: e.target.value, groupId: st?.groups.length === 1 ? st.groups[0]._id : "", stage: st?.format === "knockout" ? "semi" : st ? "group" : "league" }); }}>
                <option value="">No stage (league)</option>{stages.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </Select>
            </Field>
            {chosenStage && (
              <Field label={chosenStage.format === "groups" ? "Group" : "Team list"}>
                <Select value={one.groupId} onChange={(e) => setOne({ ...one, groupId: e.target.value })}>
                  <option value="">{chosenStage.format === "groups" ? "Choose group" : "Any team"}</option>{chosenStage.groups.map((g) => <option key={g._id} value={g._id}>{g.name}</option>)}
                </Select>
              </Field>
            )}
            <Field label="Match type"><Select value={one.stage} onChange={(e) => setOne({ ...one, stage: e.target.value })}>{KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
            <Field label="Label (optional)" hint="e.g. Semi-final 1, Group A · Matchday 3"><Input value={one.round} onChange={(e) => setOne({ ...one, round: e.target.value })} /></Field>
            <Field label="Home"><Select required value={one.homeTeamId} onChange={(e) => setOne({ ...one, homeTeamId: e.target.value })}><option value="">Choose</option>{pickable.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}</Select></Field>
            <Field label="Away"><Select required value={one.awayTeamId} onChange={(e) => setOne({ ...one, awayTeamId: e.target.value })}><option value="">Choose</option>{pickable.filter((t) => t._id !== one.homeTeamId).map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}</Select></Field>
            <Field label="Kick-off"><Input type="datetime-local" required value={one.kickoffAt} onChange={(e) => setOne({ ...one, kickoffAt: e.target.value })} /></Field>
            <Field label="Matchday"><Input type="number" min={1} value={one.matchday} onChange={(e) => setOne({ ...one, matchday: Number(e.target.value) })} /></Field>
            <Field label="Venue"><Input value={one.venue} onChange={(e) => setOne({ ...one, venue: e.target.value })} /></Field>
            <div className="flex items-end md:col-span-3"><SmallButton type="submit" tone="primary">Add match</SmallButton></div>
          </form>
        </Panel>
      </div>

      <div className="mt-6 mb-2 flex flex-wrap items-center gap-2">
        <p className="mr-2 font-cond text-xs tracking-[0.2em] text-muted uppercase">Show</p>
        {[["", "All"], ...stages.map((s) => [s._id, s.name]), ["none", "No stage"]].map(([v, l]) => (
          <button key={v} onClick={() => setFilter(v)} className={`px-3 py-1 font-cond text-xs tracking-wider uppercase ${filter === v ? "bg-crimson text-white" : "bg-ink-2 text-cream/70"}`}>{l}</button>
        ))}
      </div>
      <div className="overflow-x-auto border border-white/10">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="bg-ink-2 font-cond text-[11px] tracking-[0.2em] text-muted uppercase">
            <tr><th className="p-3 text-left">When</th><th className="p-3 text-left">Stage</th><th className="p-3 text-left">Round</th><th className="p-3 text-left">Match</th><th className="p-3">Score</th><th className="p-3 text-left">Status</th><th className="p-3" /></tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {shown.map((m) => (
              <tr key={m._id}>
                <td className="p-3 whitespace-nowrap text-cream/70">{new Date(m.kickoffAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</td>
                <td className="p-3 text-cream/70">{m.stageId ? stageName.get(m.stageId) : "League"}</td>
                <td className="p-3">{matchLabel(m, m.groupId ? groupName.get(m.groupId) : null)}</td>
                <td className="p-3">{teamName(m.homeTeamId)} <span className="text-cream/40">v</span> {teamName(m.awayTeamId)}</td>
                <td className="p-3 text-center font-display text-gold">{m.status === "scheduled" ? "–" : `${m.homeScore}-${m.awayScore}`}</td>
                <td className="p-3"><Badge color={STATUS_COLOR[m.status]}>{m.status}</Badge></td>
                <td className="p-3 text-right whitespace-nowrap">
                  <Link href={`/admin/fixtures/${m._id}`} className="mr-3 font-cond text-xs tracking-wider text-gold uppercase hover:underline">Run / edit</Link>
                  {(m.status === "scheduled" || m.status === "postponed") && <button onClick={() => remove(m)} className="font-cond text-xs tracking-wider text-cream/50 uppercase hover:text-crimson">Delete</button>}
                </td>
              </tr>
            ))}
            {shown.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-cream/50">No matches here yet.</td></tr>}
          </tbody>
        </table>
      </div>

      <DeleteFixtures matches={matches} stageCount={stages.length} onDone={load} />
    </div>
  );
}
