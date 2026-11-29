import mongoose, { Schema, Document, Model, Types } from "mongoose";

export const EVENT_TYPES = ["goal", "own_goal", "penalty_goal", "penalty_miss", "yellow", "red", "sub"] as const;
export type MatchEventType = (typeof EVENT_TYPES)[number];
export const MATCH_STATUSES = ["scheduled", "live", "ht", "ft", "postponed"] as const;
export type MatchStatus = (typeof MATCH_STATUSES)[number];

export interface MatchEvent {
  _id?: Types.ObjectId;
  minute: number;
  type: MatchEventType;
  teamId: Types.ObjectId;
  playerId?: Types.ObjectId;
  assistPlayerId?: Types.ObjectId;
  note?: string;
}

export interface IMatch extends Document {
  seasonId: Types.ObjectId;
  matchday: number;
  stage: "league" | "semi" | "final" | "other";
  homeTeamId: Types.ObjectId;
  awayTeamId: Types.ObjectId;
  kickoffAt: Date;
  venue?: string;
  status: MatchStatus;
  homeScore: number;
  awayScore: number;
  events: MatchEvent[];
  motmPlayerId?: Types.ObjectId;
  cleanSheetKeepers: Types.ObjectId[];
  report?: string;
  liveStartedAt?: Date;
  version: number;
}

const EventSchema = new Schema<MatchEvent>({
  minute: { type: Number, required: true, min: 0, max: 130 },
  type: { type: String, enum: EVENT_TYPES, required: true },
  teamId: { type: Schema.Types.ObjectId, ref: "Team", required: true },
  playerId: { type: Schema.Types.ObjectId, ref: "Player" },
  assistPlayerId: { type: Schema.Types.ObjectId, ref: "Player" },
  note: String,
});

const MatchSchema = new Schema<IMatch>(
  {
    seasonId: { type: Schema.Types.ObjectId, ref: "Season", required: true, index: true },
    matchday: { type: Number, default: 1 },
    stage: { type: String, enum: ["league", "semi", "final", "other"], default: "league" },
    homeTeamId: { type: Schema.Types.ObjectId, ref: "Team", required: true },
    awayTeamId: { type: Schema.Types.ObjectId, ref: "Team", required: true },
    kickoffAt: { type: Date, required: true, index: true },
    venue: String,
    status: { type: String, enum: MATCH_STATUSES, default: "scheduled", index: true },
    homeScore: { type: Number, default: 0 },
    awayScore: { type: Number, default: 0 },
    events: [EventSchema],
    motmPlayerId: { type: Schema.Types.ObjectId, ref: "Player" },
    cleanSheetKeepers: [{ type: Schema.Types.ObjectId, ref: "Player" }],
    report: String,
    liveStartedAt: Date,
    version: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const Match: Model<IMatch> = mongoose.models.Match || mongoose.model<IMatch>("Match", MatchSchema);

/** Score implied by the event list (goals count for teamId; own goals count for the opponent). */
export function scoreFromEvents(m: Pick<IMatch, "homeTeamId" | "awayTeamId" | "events">) {
  let home = 0, away = 0;
  for (const e of m.events) {
    const isHome = String(e.teamId) === String(m.homeTeamId);
    const scorerIsHome = e.type === "own_goal" ? !isHome : isHome;
    if (e.type === "goal" || e.type === "penalty_goal" || e.type === "own_goal") {
      if (scorerIsHome) home++;
      else away++;
    }
  }
  return { home, away };
}
