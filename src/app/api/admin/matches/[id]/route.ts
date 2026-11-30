import { NextRequest, NextResponse } from "next/server";
import { refreshLeaguePages } from "@/lib/revalidate";
import { z } from "zod";
import { Types } from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { HttpError, requireRole, withAuth } from "@/lib/auth";
import { audit } from "@/models/League";
import { EVENT_TYPES, MATCH_KINDS, MATCH_STATUSES, Match, scoreFromEvents } from "@/models/Match";
import { serializeMatch } from "@/lib/public/data";
import { publishTo } from "@/lib/realtime";
import { sendPush } from "@/lib/push";
import { Team } from "@/models/League";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };
const oid = z.string().regex(/^[a-f0-9]{24}$/i);

const patch = z.object({
  kickoffAt: z.string().min(10).optional(),
  venue: z.string().max(80).optional(),
  matchday: z.number().int().min(1).max(99).optional(),
  stage: z.enum(MATCH_KINDS).optional(),
  round: z.string().trim().max(60).optional(),
  status: z.enum(MATCH_STATUSES).optional(),
  motmPlayerId: oid.nullable().optional(),
  cleanSheetKeepers: z.array(oid).max(2).optional(),
  report: z.string().max(5000).optional(),
  addEvent: z.object({
    minute: z.number().int().min(0).max(130),
    type: z.enum(EVENT_TYPES),
    teamId: oid,
    playerId: oid.optional(),
    assistPlayerId: oid.optional(),
    note: z.string().max(120).optional(),
  }).optional(),
  removeEventId: oid.optional(),
});

export const PATCH = withAuth(async (req: NextRequest, { params }: Ctx) => {
  const actor = await requireRole("admin");
  const { id } = await params;
  const parsed = patch.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid update");
  await connectDB();
  const m = await Match.findById(id);
  if (!m) throw new HttpError(404, "Match not found");
  const d = parsed.data;

  if (d.addEvent) {
    const teamOk = [String(m.homeTeamId), String(m.awayTeamId)].includes(d.addEvent.teamId);
    if (!teamOk) throw new HttpError(400, "That team isn't in this match");
    m.events.push({
      minute: d.addEvent.minute, type: d.addEvent.type, teamId: new Types.ObjectId(d.addEvent.teamId),
      playerId: d.addEvent.playerId ? new Types.ObjectId(d.addEvent.playerId) : undefined,
      assistPlayerId: d.addEvent.assistPlayerId ? new Types.ObjectId(d.addEvent.assistPlayerId) : undefined,
      note: d.addEvent.note,
    });
    m.events.sort((a, b) => a.minute - b.minute);
  }
  if (d.removeEventId) m.events = m.events.filter((e) => String(e._id) !== d.removeEventId);
  if (d.kickoffAt) m.kickoffAt = new Date(d.kickoffAt);
  if (d.venue !== undefined) m.venue = d.venue;
  if (d.matchday) m.matchday = d.matchday;
  if (d.stage) m.stage = d.stage;
  if (d.round !== undefined) m.round = d.round || undefined;
  if (d.report !== undefined) m.report = d.report;
  if (d.motmPlayerId !== undefined) m.motmPlayerId = d.motmPlayerId ? new Types.ObjectId(d.motmPlayerId) : undefined;
  if (d.cleanSheetKeepers) m.cleanSheetKeepers = d.cleanSheetKeepers.map((x) => new Types.ObjectId(x));
  let kickedOff = false;
  if (d.status) {
    if (d.status === "live" && !m.liveStartedAt) { m.liveStartedAt = new Date(); kickedOff = true; }
    m.status = d.status;
  }

  const score = scoreFromEvents(m);
  m.homeScore = score.home;
  m.awayScore = score.away;
  m.version += 1;
  await m.save();

  const out = serializeMatch(m.toObject());
  if (kickedOff) {
    const [h, a] = await Promise.all([Team.findById(m.homeTeamId).select("name").lean(), Team.findById(m.awayTeamId).select("name").lean()]);
    await sendPush({ topic: "matches" }, { title: "Kick-off!", body: `${h?.name} v ${a?.name} is live`, url: `/matches/${id}`, tag: `match-${id}` });
  }
  await publishTo(`match-${id}`, "sync", { version: out.version });
  if (d.status || d.addEvent?.type.includes("goal")) {
    await audit(actor, d.status ? `match_${d.status}` : "match_goal", id, { score: `${out.homeScore}-${out.awayScore}` });
  }
  refreshLeaguePages();
  return NextResponse.json({ match: out });
});

export const DELETE = withAuth(async (_req: NextRequest, { params }: Ctx) => {
  const actor = await requireRole("admin");
  const { id } = await params;
  await connectDB();
  const m = await Match.findById(id);
  if (!m) throw new HttpError(404, "Match not found");
  if (m.status !== "scheduled" && m.status !== "postponed") throw new HttpError(409, "Only scheduled or postponed matches can be deleted");
  await m.deleteOne();
  await audit(actor, "match_deleted", id);
  refreshLeaguePages();
  return NextResponse.json({ ok: true });
});
