import mongoose, { Schema, Document, Model, Types } from "mongoose";

export const PUSH_TOPICS = ["auction", "matches", "news"] as const;
export type PushTopic = (typeof PUSH_TOPICS)[number];

export interface IPushSub extends Document {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  topics: PushTopic[];
  userId?: Types.ObjectId;
}

const PushSubSchema = new Schema<IPushSub>(
  {
    endpoint: { type: String, required: true, unique: true },
    keys: { p256dh: { type: String, required: true }, auth: { type: String, required: true } },
    topics: [{ type: String, enum: PUSH_TOPICS }],
    userId: { type: Schema.Types.ObjectId, ref: "User", index: true },
  },
  { timestamps: true }
);

export const PushSub: Model<IPushSub> = mongoose.models.PushSub || mongoose.model<IPushSub>("PushSub", PushSubSchema);
