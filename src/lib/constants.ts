/** Client-safe constants shared by models, validation and UI (no mongoose imports here). */

export const POSITIONS = ["Goalkeeper", "Defender", "Midfielder", "Forward"] as const;
export type Position = (typeof POSITIONS)[number];

export const PLAYER_STATUSES = ["pending", "approved", "rejected", "in_pool", "sold", "unsold"] as const;
export type PlayerStatus = (typeof PLAYER_STATUSES)[number];

/** Statuses visible on public pages. */
export const PUBLIC_STATUSES: PlayerStatus[] = ["approved", "in_pool", "sold", "unsold"];

export interface PhotoTransform {
  scale: number;
  x: number;
  y: number;
  rotate: number;
}
