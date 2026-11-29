import mongoose, { Schema, Document, Model, Types } from "mongoose";

export interface Increment {
  /** Applies while the current bid is below this amount. Use a large number for the last band. */
  upTo: number;
  step: number;
}

export interface SaleRecord {
  playerId: Types.ObjectId;
  teamId: Types.ObjectId;
  amount: number;
  round: number;
  at: Date;
}

export type SessionStatus = "setup" | "live" | "paused" | "ended";

export interface IAuctionSession extends Document {
  seasonId: Types.ObjectId;
  status: SessionStatus;
  round: number;
  currentPlayerId?: Types.ObjectId | null;
  currentBasePrice?: number | null;
  currentBid?: number | null;
  currentBidTeamId?: Types.ObjectId | null;
  endsAt?: Date | null;
  pausedRemainingMs?: number | null;
  bidTimerSec: number;
  antiSnipeSec: number;
  defaultBasePrice: number;
  increments: Increment[];
  queue: Types.ObjectId[];
  sales: SaleRecord[];
  version: number;
  updatedAt: Date;
}

const SessionSchema = new Schema<IAuctionSession>(
  {
    seasonId: { type: Schema.Types.ObjectId, ref: "Season", required: true, unique: true },
    status: { type: String, enum: ["setup", "live", "paused", "ended"], default: "setup" },
    round: { type: Number, default: 1 },
    currentPlayerId: { type: Schema.Types.ObjectId, ref: "Player", default: null },
    currentBasePrice: { type: Number, default: null },
    currentBid: { type: Number, default: null },
    currentBidTeamId: { type: Schema.Types.ObjectId, ref: "Team", default: null },
    endsAt: { type: Date, default: null },
    pausedRemainingMs: { type: Number, default: null },
    bidTimerSec: { type: Number, default: 30, min: 5, max: 600 },
    antiSnipeSec: { type: Number, default: 10, min: 0, max: 120 },
    defaultBasePrice: { type: Number, default: 5000, min: 0 },
    increments: {
      type: [{ _id: false, upTo: Number, step: Number }],
      default: () => [
        { upTo: 20000, step: 1000 },
        { upTo: 50000, step: 2000 },
        { upTo: 1e12, step: 5000 },
      ],
    },
    queue: [{ type: Schema.Types.ObjectId, ref: "Player" }],
    sales: [
      {
        _id: false,
        playerId: { type: Schema.Types.ObjectId, ref: "Player" },
        teamId: { type: Schema.Types.ObjectId, ref: "Team" },
        amount: Number,
        round: Number,
        at: Date,
      },
    ],
    version: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const AuctionSession: Model<IAuctionSession> =
  mongoose.models.AuctionSession || mongoose.model<IAuctionSession>("AuctionSession", SessionSchema);

export interface IBid extends Document {
  sessionId: Types.ObjectId;
  playerId: Types.ObjectId;
  teamId: Types.ObjectId;
  userId: Types.ObjectId;
  amount: number;
  round: number;
  createdAt: Date;
}

const BidSchema = new Schema<IBid>(
  {
    sessionId: { type: Schema.Types.ObjectId, ref: "AuctionSession", required: true },
    playerId: { type: Schema.Types.ObjectId, ref: "Player", required: true },
    teamId: { type: Schema.Types.ObjectId, ref: "Team", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    amount: { type: Number, required: true },
    round: { type: Number, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
BidSchema.index({ sessionId: 1, playerId: 1, createdAt: -1 });

export const Bid: Model<IBid> = mongoose.models.Bid || mongoose.model<IBid>("Bid", BidSchema);
