import mongoose, { Schema, Document, Model, Types } from "mongoose";

import { POSITIONS, PLAYER_STATUSES, PUBLIC_STATUSES, type Position, type PlayerStatus, type PhotoTransform } from "@/lib/constants";

export { POSITIONS, PLAYER_STATUSES, PUBLIC_STATUSES };
export type { Position, PlayerStatus, PhotoTransform };

export interface IPlayer extends Document {
  regNo?: string;
  fullname: string;
  dob: string;
  email: string;
  phone: string;
  position: string;
  place: string;
  foot?: "Right" | "Left" | "Both";
  prevTeam?: string;
  /** Original upload (kept for re-processing). */
  image: string;
  /** Background-removed PNG used on cards. */
  cutout?: string;
  photoTransform?: PhotoTransform;
  /** Last AI-generated photo awaiting review (raw, before cut-out). */
  aiImage?: string;
  aiKit?: "league" | "team";
  aiGenerations?: number;
  /** The pre-AI cut-out, kept so an admin can revert. */
  cutoutBackup?: string;
  status: PlayerStatus;
  rejectionReason?: string;
  basePrice?: number;
  tier?: "marquee" | "A" | "B" | "C";
  soldPrice?: number;
  teamId?: Types.ObjectId;
  seasonId?: Types.ObjectId;
  userId?: Types.ObjectId;
  approvedBy?: Types.ObjectId;
  approvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const PhotoTransformSchema = new Schema<PhotoTransform>(
  {
    scale: { type: Number, default: 1 },
    x: { type: Number, default: 0 },
    y: { type: Number, default: 0 },
    rotate: { type: Number, default: 0 },
  },
  { _id: false }
);

const PlayerSchema: Schema<IPlayer> = new Schema(
  {
    regNo: { type: String, index: true, sparse: true, unique: true },
    fullname: { type: String, required: true, trim: true },
    dob: { type: String, required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    position: { type: String, required: true },
    place: { type: String, required: true, trim: true },
    foot: { type: String, enum: ["Right", "Left", "Both"] },
    prevTeam: { type: String, trim: true },
    image: { type: String, required: true },
    cutout: { type: String },
    photoTransform: { type: PhotoTransformSchema },
    aiImage: { type: String },
    aiKit: { type: String, enum: ["league", "team"] },
    aiGenerations: { type: Number, default: 0 },
    cutoutBackup: { type: String },
    status: { type: String, enum: PLAYER_STATUSES, default: "pending", index: true },
    rejectionReason: { type: String },
    basePrice: { type: Number },
    tier: { type: String, enum: ["marquee", "A", "B", "C"] },
    soldPrice: { type: Number },
    teamId: { type: Schema.Types.ObjectId, ref: "Team", index: true },
    seasonId: { type: Schema.Types.ObjectId, ref: "Season", index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    approvedAt: { type: Date },
  },
  { timestamps: true }
);

// Public lists filter by status and sort by newest / highest price; team pages list a squad by price.
PlayerSchema.index({ status: 1, createdAt: -1 });
PlayerSchema.index({ status: 1, soldPrice: -1, createdAt: -1 });
PlayerSchema.index({ teamId: 1, status: 1, soldPrice: -1 });

const Player: Model<IPlayer> =
  mongoose.models.Player || mongoose.model<IPlayer>("Player", PlayerSchema);

export default Player;
