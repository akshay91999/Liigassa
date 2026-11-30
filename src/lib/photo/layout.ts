/**
 * Pure geometry for placing a face-detected cut-out onto the canonical 4:5
 * card canvas. Kept free of DOM/MediaPipe so it can be unit-tested.
 */

export const CANVAS_W = 1000;
export const CANVAS_H = 1250;

/** Where every player's face should land on the 4:5 canvas. */
export const TARGET = {
  faceHeight: 0.24 * CANVAS_H, // face box height
  faceCenterX: 0.5 * CANVAS_W,
  faceCenterY: 0.24 * CANVAS_H,
};

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Placement {
  scale: number;
  dx: number;
  dy: number;
}

/** Scale + offset that maps the source face box onto TARGET. */
export function placeByFace(face: Box): Placement {
  const scale = TARGET.faceHeight / face.h;
  const cx = face.x + face.w / 2;
  const cy = face.y + face.h / 2;
  return {
    scale,
    dx: TARGET.faceCenterX - cx * scale,
    dy: TARGET.faceCenterY - cy * scale,
  };
}

/**
 * Chest-up photos leave a gap under the body. Close it so the player stands on
 * the bottom edge like the Season 2 cards: first nudge down (up to 10% of the
 * canvas), then enlarge around the face (up to 1.6×) for whatever gap remains.
 */
export function anchorToBottom(p: Placement, subject: Box): Placement {
  const bottom = p.dy + (subject.y + subject.h) * p.scale;
  let gap = CANVAS_H - bottom;
  if (gap <= 0) return p;
  const shift = Math.min(gap, 0.1 * CANVAS_H);
  let out = { ...p, dy: p.dy + shift };
  gap -= shift;
  if (gap <= 0.5) return out;
  const cx = TARGET.faceCenterX;
  const cy = TARGET.faceCenterY + shift;
  const k = Math.min(1.6, (CANVAS_H - cy) / (bottom + shift - cy));
  out = { scale: out.scale * k, dx: cx - (cx - out.dx) * k, dy: cy - (cy - out.dy) * k };
  return out;
}

/**
 * Never let the body run past the canvas edges (that leaves a hard, straight cut).
 * Turned poses (hands on hips, one elbow out) are off-centre around the face, so first
 * shrink only if the body is genuinely wider than the canvas, then slide it sideways
 * until both sides fit.
 */
export function keepInside(p: Placement, subject: Box, margin = 0.015 * CANVAS_W): Placement {
  let out = { ...p };
  const maxW = CANVAS_W - 2 * margin;
  const width = subject.w * out.scale;
  if (width > maxW) {
    const k = maxW / width;
    // shrink around the top-centre of the head so the head stays put; the card fades the bottom
    const cx = TARGET.faceCenterX;
    const cy = out.dy + subject.y * out.scale;
    out = { scale: out.scale * k, dx: cx - (cx - out.dx) * k, dy: cy - (cy - out.dy) * k };
  }
  const left = out.dx + subject.x * out.scale;
  const right = left + subject.w * out.scale;
  if (left < margin) out.dx += margin - left;
  else if (right > CANVAS_W - margin) out.dx -= right - (CANVAS_W - margin);
  return out;
}

export interface FaceCandidate {
  box: Box;
  score: number;
}

/**
 * Pick the player's real face from the detector's results. The detector sometimes reports
 * hands, goalkeeper gloves or a crest as a "face", and those are often bigger than the
 * head — so never trust size. Keep confident boxes in the upper half of the body and take
 * the highest one (the head sits above the hands in a standing shot).
 */
export function pickFace(faces: FaceCandidate[], subject: Box): Box | null {
  const upperLimit = subject.y + subject.h * 0.5;
  const valid = faces.filter((f) => f.score >= 0.5 && f.box.h > 0 && f.box.y + f.box.h / 2 <= upperLimit);
  if (!valid.length) return null;
  valid.sort((a, b) => (a.box.y + a.box.h / 2) - (b.box.y + b.box.h / 2));
  return valid[0].box;
}

/**
 * Never cut the head: if the top of the player (hair) lands above the canvas, slide the
 * photo down until it fits with a little headroom. Anything pushed past the bottom edge is
 * simply the lower body, which the card fades out anyway.
 */
export function keepHeadIn(p: Placement, subject: Box, headroom = 0.025 * CANVAS_H): Placement {
  const top = p.dy + subject.y * p.scale;
  if (top >= headroom) return p;
  return { ...p, dy: p.dy + (headroom - top) };
}

/**
 * Fallback when no face is found: fit the visible subject (alpha bounds)
 * into the canvas, centred horizontally and anchored to the bottom edge.
 */
export function placeBySubject(subject: Box): Placement {
  const scale = Math.min((CANVAS_W * 0.9) / subject.w, (CANVAS_H * 0.92) / subject.h);
  return {
    scale,
    dx: CANVAS_W / 2 - (subject.x + subject.w / 2) * scale,
    dy: CANVAS_H - (subject.y + subject.h) * scale,
  };
}

/** Bounding box of pixels whose alpha exceeds the threshold. */
export function alphaBounds(alpha: ArrayLike<number>, width: number, height: number, threshold = 0.5): Box | null {
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (alpha[y * width + x] > threshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}
