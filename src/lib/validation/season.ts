import { z } from "zod";

const optDate = z.union([z.string().min(10), z.literal(""), z.null()]).optional()
  // empty → undefined, which clears the date when assigned to the season document
  .transform((v) => (v ? new Date(v) : undefined))
  .refine((d) => d === undefined || !Number.isNaN(d.getTime()), "Invalid date");

export const seasonSchema = z.object({
  name: z.string().trim().min(2).max(40),
  number: z.coerce.number().int().min(1).max(99),
  year: z.union([z.coerce.number().int().min(2000).max(2100), z.literal(""), z.null()]).optional().transform((v) => (v === "" ? null : v)),
  status: z.enum(["upcoming", "registration", "auction", "ongoing", "completed"]).default("upcoming"),
  registrationOpen: z.boolean().default(false),
  registrationCloseAt: optDate,
  auctionAt: optDate,
  kickoffAt: optDate,
  championName: z.string().trim().max(80).optional().default(""),
  runnerUpName: z.string().trim().max(80).optional().default(""),
  notes: z.string().trim().max(500).optional().default(""),
  heroImage: z.string().trim().max(500).refine((v) => !v || v.startsWith("/") || /^https:\/\//.test(v), "Use an uploaded image or an https:// link").optional().default(""),
  heroCaption: z.string().trim().max(80).optional().default(""),
});
