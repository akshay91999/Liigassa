import mongoose, { Schema, Document, Model, Types } from "mongoose";

export const ROLES = ["admin", "owner", "player"] as const;
export type Role = (typeof ROLES)[number];

export interface IUser extends Document {
  name: string;
  email: string;
  phone?: string;
  passwordHash: string;
  role: Role;
  teamId?: Types.ObjectId;
  playerId?: Types.ObjectId;
  disabled?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, required: true, index: true },
    teamId: { type: Schema.Types.ObjectId, ref: "Team" },
    playerId: { type: Schema.Types.ObjectId, ref: "Player" },
    disabled: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const User: Model<IUser> = mongoose.models.User || mongoose.model<IUser>("User", UserSchema);

export default User;
