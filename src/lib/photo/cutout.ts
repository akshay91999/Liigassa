"use client";

/**
 * In-browser player photo pipeline (no server cost, photo never leaves the
 * device until the player submits):
 *   1. person segmentation (MediaPipe selfie-multiclass) → transparent cut-out
 *   2. face detection (MediaPipe BlazeFace) → face box
 *   3. place the cut-out on a 1000×1250 canvas so every player's face lands
 *      at the same size and position on the auction card.
 */
import type { FaceDetector, ImageSegmenter } from "@mediapipe/tasks-vision";
import { encodeTransparent } from "./compress";
import { CANVAS_H, CANVAS_W, alphaBounds, anchorToBottom, keepHeadIn, keepInside, pickFace, placeByFace, placeBySubject, type Box } from "./layout";

const WASM_BASE = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm";
const SEGMENTER_MODEL =
  "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite";
const FACE_MODEL =
  "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/latest/blaze_face_short_range.tflite";

const MAX_SIDE = 1600;

export type CutoutWarning = "no_face" | "multiple_faces" | "low_resolution" | "segmentation_failed";

export interface CutoutResult {
  /** Transparent WebP (PNG on Safari), 1000×1250, face-normalised. */
  blob: Blob;
  previewUrl: string;
  warnings: CutoutWarning[];
}

let models: Promise<{ segmenter: ImageSegmenter; face: FaceDetector }> | null = null;

function loadModels() {
  if (!models) {
    models = (async () => {
      const vision = await import("@mediapipe/tasks-vision");
      const fileset = await vision.FilesetResolver.forVisionTasks(WASM_BASE);
      const [segmenter, face] = await Promise.all([
        vision.ImageSegmenter.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: SEGMENTER_MODEL, delegate: "CPU" },
          runningMode: "IMAGE",
          outputConfidenceMasks: true,
          outputCategoryMask: false,
        }),
        vision.FaceDetector.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: FACE_MODEL, delegate: "CPU" },
          runningMode: "IMAGE",
          minDetectionConfidence: 0.5,
        }),
      ]);
      return { segmenter, face };
    })().catch((e) => {
      models = null;
      throw e;
    });
  }
  return models;
}

/** Start downloading the models early (e.g. when the photo step mounts). */
export function preloadCutoutModels() {
  loadModels().catch(() => {});
}

async function toCanvas(file: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c;
}

/** Person alpha (1 − background confidence), sized to the mask resolution. */
function personAlpha(segmenter: ImageSegmenter, src: HTMLCanvasElement) {
  const res = segmenter.segment(src);
  const bgMask = res.confidenceMasks?.[0];
  if (!bgMask) return null;
  const bg = bgMask.getAsFloat32Array();
  const alpha = new Float32Array(bg.length);
  for (let i = 0; i < bg.length; i++) alpha[i] = 1 - bg[i];
  const out = { alpha, width: bgMask.width, height: bgMask.height };
  res.close();
  return out;
}

/** Applies the alpha mask to the source with a soft, slightly feathered edge. */
function applyMask(src: HTMLCanvasElement, mask: { alpha: Float32Array; width: number; height: number }) {
  const m = document.createElement("canvas");
  m.width = mask.width;
  m.height = mask.height;
  const mctx = m.getContext("2d")!;
  const img = mctx.createImageData(mask.width, mask.height);
  for (let i = 0; i < mask.alpha.length; i++) {
    // smoothstep to crisp the edge while keeping hair soft
    const a = Math.min(1, Math.max(0, (mask.alpha[i] - 0.3) / 0.45));
    img.data[i * 4 + 3] = Math.round(a * a * (3 - 2 * a) * 255);
  }
  mctx.putImageData(img, 0, 0);

  const out = document.createElement("canvas");
  out.width = src.width;
  out.height = src.height;
  const ctx = out.getContext("2d")!;
  ctx.filter = "blur(1px)";
  ctx.drawImage(m, 0, 0, src.width, src.height);
  ctx.filter = "none";
  ctx.globalCompositeOperation = "source-in";
  ctx.drawImage(src, 0, 0);
  return out;
}

export async function makeCutout(file: Blob): Promise<CutoutResult> {
  const warnings: CutoutWarning[] = [];
  const { segmenter, face } = await loadModels();
  const src = await toCanvas(file);
  if (Math.max(src.width, src.height) < 700) warnings.push("low_resolution");

  const mask = personAlpha(segmenter, src);
  let cut: HTMLCanvasElement = src;
  let subject: Box | null = null;
  if (mask) {
    cut = applyMask(src, mask);
    const b = alphaBounds(mask.alpha, mask.width, mask.height);
    if (b) {
      const kx = src.width / mask.width;
      const ky = src.height / mask.height;
      subject = { x: b.x * kx, y: b.y * ky, w: b.w * kx, h: b.h * ky };
    }
  }
  if (!subject) {
    warnings.push("segmentation_failed");
    subject = { x: 0, y: 0, w: src.width, h: src.height };
  }

  const candidates = face.detect(src).detections
    .filter((d) => d.boundingBox)
    .map((d) => ({
      box: { x: d.boundingBox!.originX, y: d.boundingBox!.originY, w: d.boundingBox!.width, h: d.boundingBox!.height },
      score: d.categories?.[0]?.score ?? 1,
    }));
  const main = pickFace(candidates, subject);
  if (!main) warnings.push("no_face");
  // Only warn about a second person when another confident face sits at head height too.
  if (candidates.filter((c) => c.score >= 0.5 && c.box.y + c.box.h / 2 <= subject.y + subject.h * 0.5).length > 1) warnings.push("multiple_faces");

  const placement = keepHeadIn(
    main ? keepInside(anchorToBottom(placeByFace(main), subject), subject) : placeBySubject(subject),
    subject,
  );

  const out = document.createElement("canvas");
  out.width = CANVAS_W;
  out.height = CANVAS_H;
  const ctx = out.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(cut, placement.dx, placement.dy, cut.width * placement.scale, cut.height * placement.scale);

  const blob = await encodeTransparent(out);
  return { blob, previewUrl: URL.createObjectURL(blob), warnings };
}

export const WARNING_TEXT: Record<CutoutWarning, string> = {
  no_face: "We couldn't find a face. Use a front-facing photo so your card lines up properly.",
  multiple_faces: "More than one person is in the photo. Use a photo of just you.",
  low_resolution: "This photo is small and may look blurry on the big screen. Use a sharper one if you can.",
  segmentation_failed: "We couldn't separate you from the background. Try a photo with a plainer background.",
};
