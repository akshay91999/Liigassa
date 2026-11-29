import { z } from "zod";

const limit = z.object({ min: z.coerce.number().int().min(0), max: z.coerce.number().int().min(0) }).refine((l) => l.max >= l.min, "Max must be at least min");

export const teamSchema = z.object({
  name: z.string().trim().min(2).max(60),
  crest: z.string().trim().min(1, "Add a crest"),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#c8102e"),
  purseTotal: z.coerce.number().int().min(0),
  squadMin: z.coerce.number().int().min(1).max(40),
  squadMax: z.coerce.number().int().min(1).max(40),
  positionLimits: z.object({ Goalkeeper: limit, Defender: limit, Midfielder: limit, Forward: limit }),
  ownerUserId: z.string().optional().nullable(),
})
  .refine((t) => t.squadMax >= t.squadMin, { message: "Squad max must be at least squad min", path: ["squadMax"] })
  .refine((t) => Object.values(t.positionLimits).reduce((s, l) => s + l.min, 0) <= t.squadMax, {
    message: "Position minimums add up to more than the squad max",
    path: ["positionLimits"],
  });

export const adminAccountSchema = z.object({
  role: z.literal("admin"),
  name: z.string().trim().min(2).max(60),
  email: z.string().trim().toLowerCase().email(),
  phone: z.string().trim().optional(),
  password: z.string().min(10, "Use at least 10 characters for an admin").max(72),
});

export const ownerSchema = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.string().trim().toLowerCase().email(),
  phone: z.string().trim().optional(),
  password: z.string().min(8, "Use at least 8 characters").max(72),
  teamId: z.string().min(1, "Choose a team"),
});

export const playerAdminUpdateSchema = z.object({
  action: z.enum(["approve", "reject", "reset", "update"]),
  ids: z.array(z.string()).min(1).max(500),
  rejectionReason: z.string().trim().max(200).optional(),
  basePrice: z.coerce.number().int().min(0).optional(),
  tier: z.enum(["marquee", "A", "B", "C"]).optional(),
  fields: z
    .object({
      fullname: z.string().trim().min(2).max(60).optional(),
      position: z.enum(["Goalkeeper", "Defender", "Midfielder", "Forward"]).optional(),
      place: z.string().trim().min(2).max(40).optional(),
      foot: z.enum(["Right", "Left", "Both"]).optional(),
      photoTransform: z
        .object({ scale: z.number().min(0.3).max(3), x: z.number().min(-60).max(60), y: z.number().min(-60).max(60), rotate: z.number().min(-30).max(30) })
        .optional(),
    })
    .optional(),
});

export const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
