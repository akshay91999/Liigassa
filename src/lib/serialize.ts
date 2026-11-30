import type { IPlayer } from "@/models/Player";
import { normalizePosition } from "@/lib/validation/player";

type PlayerFieldKeys =
  | "regNo" | "fullname" | "dob" | "email" | "phone" | "position" | "place" | "foot" | "prevTeam"
  | "image" | "cutout" | "photoTransform" | "status" | "rejectionReason" | "basePrice" | "tier"
  | "soldPrice" | "teamId" | "createdAt" | "aiImage" | "aiKit" | "aiGenerations" | "cutoutBackup";
/** The plain fields we read from a lean Player document. */
type LeanPlayer = Pick<IPlayer, PlayerFieldKeys> & { _id: unknown };

/** Full player record for admins (includes contact details). */
export function adminPlayer(p: LeanPlayer) {
  return {
    _id: String(p._id),
    regNo: p.regNo ?? null,
    fullname: p.fullname,
    dob: p.dob,
    email: p.email,
    phone: p.phone,
    position: normalizePosition(p.position),
    place: p.place,
    foot: p.foot ?? null,
    prevTeam: p.prevTeam ?? null,
    original: p.image,
    image: p.cutout || p.image,
    photoTransform: p.photoTransform ?? null,
    status: p.status ?? "pending",
    rejectionReason: p.rejectionReason ?? null,
    basePrice: p.basePrice ?? null,
    tier: p.tier ?? null,
    soldPrice: p.soldPrice ?? null,
    teamId: p.teamId ? String(p.teamId) : null,
    createdAt: p.createdAt ? new Date(p.createdAt).toISOString() : null,
    aiImage: p.aiImage ?? null,
    aiKit: p.aiKit ?? null,
    aiGenerations: p.aiGenerations ?? 0,
    hasBackup: !!p.cutoutBackup,
  };
}
export type AdminPlayer = ReturnType<typeof adminPlayer>;

/** Mongo projection for public player queries: skips contact details and admin-only fields at the database. */
export const PUBLIC_PLAYER_FIELDS = "-email -phone -rejectionReason -aiImage -aiGenerations -cutoutBackup -userId -approvedBy -approvedAt -__v";

/** Public player card data (no contact details). */
export function publicPlayer(p: LeanPlayer) {
  const { email: _e, phone: _p, original: _o, rejectionReason: _r, aiImage: _a, aiGenerations: _g, hasBackup: _b, ...rest } = adminPlayer(p);
  return rest;
}
export type PublicPlayer = ReturnType<typeof publicPlayer>;
