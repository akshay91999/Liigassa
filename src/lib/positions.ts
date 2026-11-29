import type { Position } from "@/lib/constants";

export interface PositionTheme {
  code: "GK" | "DEF" | "MID" | "FWD";
  label: string;
  /** Accent colour (foil, chips, glow). */
  accent: string;
  /** Deep shade (foil edge, emblem). */
  deep: string;
  /** Left poster panel gradient. */
  panelFrom: string;
  panelTo: string;
  /** Ink used for the crest watermark on the panel. */
  ink: string;
}

/** Position colour themes. Goalkeeper gold and Midfielder blue carry over from Season 2's cards. */
export const POSITION_THEMES: Record<Position, PositionTheme> = {
  Goalkeeper: { code: "GK", label: "Goalkeeper", accent: "#e9b949", deep: "#8a5a12", panelFrom: "#f3c25a", panelTo: "#a8701a", ink: "#3a2306" },
  Defender: { code: "DEF", label: "Defender", accent: "#e8354f", deep: "#6e0717", panelFrom: "#d8283f", panelTo: "#7a0a1c", ink: "#3d0610" },
  Midfielder: { code: "MID", label: "Midfielder", accent: "#3d8bff", deep: "#0d2a66", panelFrom: "#2f6fd6", panelTo: "#123a8a", ink: "#0a1f4d" },
  Forward: { code: "FWD", label: "Forward", accent: "#2fd18a", deep: "#0b4d33", panelFrom: "#1fae6f", panelTo: "#0b5a3a", ink: "#06301f" },
};

export function themeFor(position: string): PositionTheme {
  const key = (position === "Keeper" ? "Goalkeeper" : position) as Position;
  return POSITION_THEMES[key] ?? POSITION_THEMES.Midfielder;
}
