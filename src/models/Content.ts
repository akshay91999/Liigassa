import mongoose, { Schema, Document, Model, Types } from "mongoose";

/* ───────────── Gallery album ───────────── */
export interface IAlbum extends Document {
  title: string;
  slug: string;
  seasonName: string;
  matchId?: Types.ObjectId;
  photos: { url: string; caption?: string; width?: number; height?: number }[];
  published: boolean;
  createdAt: Date;
}
const AlbumSchema = new Schema<IAlbum>(
  {
    title: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    seasonName: { type: String, default: "Season 3" },
    matchId: { type: Schema.Types.ObjectId, ref: "Match" },
    photos: [{ _id: false, url: String, caption: String, width: Number, height: Number }],
    published: { type: Boolean, default: true },
  },
  { timestamps: true }
);
export const Album: Model<IAlbum> = mongoose.models.Album || mongoose.model<IAlbum>("Album", AlbumSchema);

/* ───────────── News post ───────────── */
export interface INews extends Document {
  title: string;
  slug: string;
  excerpt: string;
  body: string; // plain text with blank-line paragraphs
  cover?: string;
  matchId?: Types.ObjectId;
  published: boolean;
  publishedAt?: Date;
  authorName: string;
  createdAt: Date;
}
const NewsSchema = new Schema<INews>(
  {
    title: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    excerpt: { type: String, default: "" },
    body: { type: String, default: "" },
    cover: String,
    matchId: { type: Schema.Types.ObjectId, ref: "Match" },
    published: { type: Boolean, default: false, index: true },
    publishedAt: Date,
    authorName: String,
  },
  { timestamps: true }
);
export const News: Model<INews> = mongoose.models.News || mongoose.model<INews>("News", NewsSchema);

/* ───────────── Sponsor ───────────── */
export const SPONSOR_TIERS = ["title", "gold", "silver", "partner"] as const;
export interface ISponsor extends Document {
  name: string;
  logo: string;
  url?: string;
  tier: (typeof SPONSOR_TIERS)[number];
  order: number;
  active: boolean;
}
const SponsorSchema = new Schema<ISponsor>(
  {
    name: { type: String, required: true },
    logo: { type: String, required: true },
    url: String,
    tier: { type: String, enum: SPONSOR_TIERS, default: "partner" },
    order: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);
export const Sponsor: Model<ISponsor> = mongoose.models.Sponsor || mongoose.model<ISponsor>("Sponsor", SponsorSchema);
