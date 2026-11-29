import "server-only";

/**
 * Google Gemini image editing ("Nano Banana") via the Interactions API.
 * Docs: https://aistudio.google.com/docs/image-generation
 */
const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";
const API_REVISION = "2026-05-20";
export const GEMINI_IMAGE_MODEL = process.env.GEMINI_IMAGE_MODEL || "gemini-nano-banana-2.1";

export function geminiConfigured() {
  return !!process.env.GEMINI_API_KEY;
}

export class GeminiError extends Error {}

/** Pulls the first image out of an Interactions response (tolerates the older generateContent shape too). */
export function extractImage(json: unknown): { data: string; mimeType: string } | null {
  const j = json as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (j?.output_image?.data) return { data: j.output_image.data, mimeType: j.output_image.mime_type ?? "image/png" };
  for (const step of j?.steps ?? []) {
    if (step?.type !== "model_output") continue;
    for (const block of step.content ?? []) {
      if (block?.type === "image" && block.data) return { data: block.data, mimeType: block.mime_type ?? "image/png" };
    }
  }
  for (const cand of j?.candidates ?? []) {
    for (const part of cand?.content?.parts ?? []) {
      const inline = part.inlineData ?? part.inline_data;
      if (inline?.data) return { data: inline.data, mimeType: inline.mimeType ?? inline.mime_type ?? "image/png" };
    }
  }
  return null;
}

/** Text the model returned instead of an image (usually a refusal/safety explanation). */
function extractText(json: unknown): string {
  const j = json as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const out: string[] = [];
  for (const step of j?.steps ?? []) for (const b of step?.content ?? []) if (b?.type === "text" && b.text) out.push(b.text);
  return out.join(" ").slice(0, 300);
}

export async function editImage(opts: { prompt: string; image: Buffer; mimeType: string; aspectRatio?: string; signal?: AbortSignal }) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new GeminiError("AI photos aren't set up. Add GEMINI_API_KEY to the server environment.");
  const res = await fetch(ENDPOINT, {
    method: "POST",
    signal: opts.signal,
    headers: { "x-goog-api-key": key, "Content-Type": "application/json", "Api-Revision": API_REVISION },
    body: JSON.stringify({
      model: GEMINI_IMAGE_MODEL,
      input: [
        { type: "text", text: opts.prompt },
        { type: "image", mime_type: opts.mimeType, data: opts.image.toString("base64") },
      ],
      // The Interactions API only accepts image/jpeg here; the cut-out step adds transparency afterwards.
      response_format: { type: "image", mime_type: "image/jpeg", aspect_ratio: opts.aspectRatio ?? "4:5", image_size: "2K" },
    }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = (json as { error?: { message?: string } } | null)?.error?.message ?? `HTTP ${res.status}`;
    throw new GeminiError(`The AI service refused the request: ${msg}`);
  }
  const img = extractImage(json);
  if (!img) throw new GeminiError(`The AI didn't return an image${extractText(json) ? `: ${extractText(json)}` : ""}. Try again or use a different photo.`);
  return { buffer: Buffer.from(img.data, "base64"), mimeType: img.mimeType };
}

/** Prompt for a card photo: same person, standing pose, plain kit, plain background for cut-out. */
export function cardPhotoPrompt(opts: { kitColor: string; kitColorName: string; trim: string; goalkeeper: boolean; teamName?: string }) {
  return [
    "Edit this photo of a real amateur footballer for their official league player card.",
    "IDENTITY: keep this exact person. Do not change the face, facial features, skin tone, hairstyle, facial hair, glasses, age or body build. The face must stay recognisably the same person.",
    `OUTFIT: dress them in a short-sleeved football ${opts.goalkeeper ? "goalkeeper " : ""}jersey, ${opts.kitColorName} (${opts.kitColor}) with ${opts.trim} trim on the collar and sleeves, matching shorts.`,
    "The jersey must have NO text, NO numbers, NO badges, NO brand logos and NO sponsor names.",
    "POSE: standing, body turned slightly, facing the camera, confident athletic pose (arms crossed or hands on hips), framed from just above the head down to the thighs, head near the top of the frame.",
    "BACKGROUND: plain, flat, light grey studio background with no shadows on it, nothing else in the frame.",
    "LIGHTING: soft, even studio lighting. Photorealistic, sharp, natural skin texture. No filters, no cartoon style, no added accessories.",
    opts.teamName ? `This is their kit for ${opts.teamName}, but do not write the team name anywhere.` : "",
  ].filter(Boolean).join("\n");
}
