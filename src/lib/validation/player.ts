import { z } from "zod";
import { POSITIONS } from "@/lib/constants";

export const MIN_AGE = 14;
export const MAX_AGE = 50;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export function ageFromDob(dob: string, now = new Date()): number | null {
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return null;
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  return age;
}

export const playerRegistrationSchema = z.object({
  fullname: z
    .string()
    .trim()
    .min(2, "Enter your full name")
    .max(60, "Name is too long")
    .regex(/^[\p{L} .'-]+$/u, "Use letters, spaces, dots and hyphens only"),
  dob: z
    .string()
    .refine((v) => {
      const age = ageFromDob(v);
      return age !== null && age >= MIN_AGE && age <= MAX_AGE;
    }, `Players must be between ${MIN_AGE} and ${MAX_AGE} years old`),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s-]/g, ""))
    .refine((v) => /^(\+91)?[6-9]\d{9}$/.test(v), "Enter a valid 10-digit mobile number"),
  position: z.enum(POSITIONS, { message: "Choose a position" }),
  place: z.string().trim().min(2, "Enter your place").max(40),
  foot: z.enum(["Right", "Left", "Both"]).optional(),
  prevTeam: z.string().trim().max(60).optional().or(z.literal("")),
  password: z.string().min(8, "Use at least 8 characters").max(72).optional(),
});

export type PlayerRegistration = z.infer<typeof playerRegistrationSchema>;

/** Map legacy position labels (Season 2 used "Keeper") to the canonical value. */
export function normalizePosition(p: string): string {
  return p === "Keeper" ? "Goalkeeper" : p;
}
