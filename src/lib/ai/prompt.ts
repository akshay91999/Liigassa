/**
 * Card-photo prompt, shared by the paid Gemini API route and the manual
 * "make it in Gemini" flow in Card Studio (shown to the admin, copyable, editable).
 */
import { themeFor } from "@/lib/positions";

const KIT_COLOR_NAMES: Record<string, string> = {
  GK: "golden yellow",
  DEF: "crimson red",
  MID: "royal blue",
  FWD: "emerald green",
};

export interface PromptInput {
  position: string;
  kit: "league" | "team";
  team?: { name: string; primaryColor: string } | null;
}

export function cardPhotoPrompt(opts: { kitColor: string; kitColorName: string; trim: string; goalkeeper: boolean; teamName?: string }) {
  return [
    "Edit this photo of a real amateur footballer for their official league player card.",
    "IDENTITY: keep this exact person. Do not change the face, facial features, skin tone, hairstyle, facial hair, glasses, age or body build. The face must stay recognisably the same person.",
    `OUTFIT: dress them in a short-sleeved football ${opts.goalkeeper ? "goalkeeper " : ""}jersey, ${opts.kitColorName} (${opts.kitColor}) with ${opts.trim} trim on the collar and sleeves, matching shorts.`,
    opts.goalkeeper
      ? "GLOVES: they are a goalkeeper, so they MUST wear a pair of goalkeeper gloves on both hands (padded, matching the kit colour with black or white detailing, no brand logos). Both gloved hands must be clearly visible."
      : "",
    "The jersey must have NO text, NO numbers, NO badges, NO brand logos and NO sponsor names.",
    opts.goalkeeper
      ? "POSE: standing, body turned slightly, facing the camera, confident goalkeeper pose with arms crossed so both gloves show (or gloved hands clapped together at chest height), framed from just above the head down to the thighs, head near the top of the frame."
      : "POSE: standing, body turned slightly, facing the camera, confident athletic pose (arms crossed or hands on hips), framed from just above the head down to the thighs, head near the top of the frame.",
    "BACKGROUND: plain, flat, light grey studio background with no shadows on it, nothing else in the frame.",
    `LIGHTING: soft, even studio lighting. Photorealistic, sharp, natural skin texture. No filters, no cartoon style, no other accessories${opts.goalkeeper ? " besides the gloves" : ""}.`,
    "FORMAT: portrait orientation, 4:5.",
    opts.teamName ? `This is their kit for ${opts.teamName}, but do not write the team name anywhere.` : "",
  ].filter(Boolean).join("\n");
}

/** The prompt for a given player: league kit in the position colour, or their team's colour. */
export function promptForPlayer({ position, kit, team }: PromptInput) {
  const t = themeFor(position);
  const goalkeeper = t.code === "GK";
  if (kit === "team" && team) {
    return cardPhotoPrompt({ kitColor: team.primaryColor, kitColorName: "in the team's main colour", trim: "white", goalkeeper, teamName: team.name });
  }
  return cardPhotoPrompt({ kitColor: t.accent, kitColorName: KIT_COLOR_NAMES[t.code], trim: "black", goalkeeper });
}
