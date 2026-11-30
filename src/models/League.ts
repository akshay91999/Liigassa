import mongoose, { Schema, Document, Model, Types } from "mongoose";

/* ───────────── Season ───────────── */

export interface ISeason extends Document {
  name: string; // "Season 3"
  slug: string; // "season-3"
  /** 1, 2, 3… — orders seasons. */
  number: number;
  year?: number;
  status: "upcoming" | "registration" | "auction" | "ongoing" | "completed";
  registrationOpen: boolean;
  registrationCloseAt?: Date;
  auctionAt?: Date;
  kickoffAt?: Date;
  /** Past seasons' clubs may not exist as Team documents, so results are stored as names. */
  championName?: string;
  runnerUpName?: string;
  notes?: string;
  /** Home page hero photo (falls back to a Season 1 floodlit trophy photo). */
  heroImage?: string;
  heroCaption?: string;
  isCurrent: boolean;
}

const SeasonSchema = new Schema<ISeason>(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    number: { type: Number, index: true },
    year: { type: Number },
    status: { type: String, enum: ["upcoming", "registration", "auction", "ongoing", "completed"], default: "upcoming" },
    registrationOpen: { type: Boolean, default: false },
    registrationCloseAt: Date,
    auctionAt: Date,
    kickoffAt: Date,
    championName: { type: String, trim: true },
    runnerUpName: { type: String, trim: true },
    notes: { type: String, trim: true },
    heroImage: { type: String, trim: true },
    heroCaption: { type: String, trim: true },
    isCurrent: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const Season: Model<ISeason> = mongoose.models.Season || mongoose.model<ISeason>("Season", SeasonSchema);

/* ───────────── Team ───────────── */

export interface PositionLimit {
  min: number;
  max: number;
}

export interface ITeam extends Document {
  name: string;
  slug: string;
  crest: string;
  primaryColor: string;
  seasonId: Types.ObjectId;
  ownerUserId?: Types.ObjectId;
  purseTotal: number;
  purseRemaining: number;
  squadMin: number;
  squadMax: number;
  positionLimits: {
    Goalkeeper: PositionLimit;
    Defender: PositionLimit;
    Midfielder: PositionLimit;
    Forward: PositionLimit;
  };
}

const LimitSchema = new Schema<PositionLimit>({ min: { type: Number, default: 0 }, max: { type: Number, default: 99 } }, { _id: false });

const TeamSchema = new Schema<ITeam>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true },
    crest: { type: String, required: true },
    primaryColor: { type: String, default: "#c8102e" },
    seasonId: { type: Schema.Types.ObjectId, ref: "Season", required: true, index: true },
    ownerUserId: { type: Schema.Types.ObjectId, ref: "User" },
    purseTotal: { type: Number, required: true, min: 0 },
    purseRemaining: { type: Number, required: true, min: 0 },
    squadMin: { type: Number, default: 11 },
    squadMax: { type: Number, default: 15 },
    positionLimits: {
      Goalkeeper: { type: LimitSchema, default: () => ({ min: 1, max: 2 }) },
      Defender: { type: LimitSchema, default: () => ({ min: 3, max: 6 }) },
      Midfielder: { type: LimitSchema, default: () => ({ min: 3, max: 6 }) },
      Forward: { type: LimitSchema, default: () => ({ min: 2, max: 5 }) },
    },
  },
  { timestamps: true }
);
TeamSchema.index({ seasonId: 1, slug: 1 }, { unique: true });

export const Team: Model<ITeam> = mongoose.models.Team || mongoose.model<ITeam>("Team", TeamSchema);

/* ───────────── AdminAction (audit log) ───────────── */

export interface IAdminAction extends Document {
  actorId: Types.ObjectId;
  actorName: string;
  action: string;
  target?: string;
  payload?: Record<string, unknown>;
  createdAt: Date;
}

const AdminActionSchema = new Schema<IAdminAction>(
  {
    actorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    actorName: String,
    action: { type: String, required: true, index: true },
    target: String,
    payload: Schema.Types.Mixed,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const AdminAction: Model<IAdminAction> =
  mongoose.models.AdminAction || mongoose.model<IAdminAction>("AdminAction", AdminActionSchema);

export async function audit(actor: { sub: string; name: string }, action: string, target?: string, payload?: Record<string, unknown>) {
  await AdminAction.create({ actorId: actor.sub, actorName: actor.name, action, target, payload });
}

/** The season marked current (creates Season 3 on first use). */
export async function currentSeason(): Promise<ISeason> {
  const s = await Season.findOne({ isCurrent: true });
  if (s) return s;
  return Season.create({ name: "Season 3", slug: "season-3", number: 3, year: new Date().getFullYear(), status: "registration", registrationOpen: true, isCurrent: true });
}

/* ───────────── Stage (group stage, super round, knockout…) ───────────── */

export interface IStageGroup {
  _id: Types.ObjectId;
  name: string;
  teamIds: Types.ObjectId[];
}

export interface IStage extends Document {
  seasonId: Types.ObjectId;
  name: string;
  order: number;
  format: "groups" | "knockout";
  /** Round-robin legs inside each group: 1 = single, 2 = home and away. */
  legs: 1 | 2;
  /** Informational: how many teams per group go through (used as the default when advancing). */
  qualifyPerGroup?: number;
  groups: IStageGroup[];
}

const StageGroupSchema = new Schema<IStageGroup>({
  name: { type: String, required: true, trim: true },
  teamIds: [{ type: Schema.Types.ObjectId, ref: "Team" }],
});

const StageSchema = new Schema<IStage>(
  {
    seasonId: { type: Schema.Types.ObjectId, ref: "Season", required: true, index: true },
    name: { type: String, required: true, trim: true },
    order: { type: Number, default: 1 },
    format: { type: String, enum: ["groups", "knockout"], required: true },
    legs: { type: Number, enum: [1, 2], default: 1 },
    qualifyPerGroup: { type: Number, min: 0 },
    groups: [StageGroupSchema],
  },
  { timestamps: true }
);

export const Stage: Model<IStage> = mongoose.models.Stage || mongoose.model<IStage>("Stage", StageSchema);
