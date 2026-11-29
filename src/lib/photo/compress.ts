"use client";

/**
 * Vercel functions reject request bodies over 4.5 MB, and phone photos are often
 * 4–8 MB. Resize/re-encode in the browser before uploading.
 */
export async function compressImage(file: Blob, opts: { maxSide?: number; quality?: number; name?: string } = {}): Promise<File> {
  const { maxSide = 1600, quality = 0.85, name = "photo.jpg" } = opts;
  if (file.type === "image/svg+xml") return new File([file], name, { type: file.type });
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  const blob: Blob = await new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Couldn't compress the image"))), "image/jpeg", quality));
  // Never upload something bigger than the original.
  if (blob.size >= file.size && file instanceof File && file.type === "image/jpeg") return file;
  return new File([blob], name.replace(/\.\w+$/, ".jpg"), { type: "image/jpeg" });
}

/** Encodes a transparent canvas compactly: WebP where supported (keeps alpha), else PNG. */
export async function encodeTransparent(canvas: HTMLCanvasElement): Promise<Blob> {
  const webp: Blob | null = await new Promise((res) => canvas.toBlob(res, "image/webp", 0.9));
  if (webp && webp.type === "image/webp") return webp;
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("PNG encode failed"))), "image/png"));
}

export function extFor(blob: Blob) {
  return blob.type === "image/webp" ? "webp" : "png";
}
