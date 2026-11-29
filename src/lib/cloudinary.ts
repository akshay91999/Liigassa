import { v2 as cloudinary, UploadApiResponse } from "cloudinary";
import { Readable } from "stream";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

/** Uploads a buffer to Cloudinary and resolves with the upload result. */
export function uploadBuffer(
  buffer: Buffer,
  options: Record<string, unknown> = {}
): Promise<UploadApiResponse> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
      if (error) reject(error);
      else if (result) resolve(result);
      else reject(new Error("Unknown Cloudinary upload error"));
    });
    Readable.from(buffer).pipe(stream);
  });
}

/**
 * Server-side fallback when the browser could not produce a cut-out:
 * Cloudinary's AI background removal, delivered as a transparent PNG.
 * Requires the Cloudinary AI Background Removal add-on on the account.
 */
export function cutoutUrlFor(publicId: string): string {
  return cloudinary.url(publicId, {
    secure: true,
    format: "png",
    transformation: [{ effect: "background_removal" }, { effect: "trim" }],
  });
}

export default cloudinary;
