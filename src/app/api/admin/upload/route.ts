import { NextRequest, NextResponse } from "next/server";
import { HttpError, requireRole, withAuth } from "@/lib/auth";
import { uploadBuffer } from "@/lib/cloudinary";

export const runtime = "nodejs";

const FOLDERS = ["crests", "sponsors", "gallery", "news"] as const;
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/svg+xml"];
const MAX = 8 * 1024 * 1024;

/** Admin image upload to Cloudinary. Returns secure URLs in the same order. */
export const POST = withAuth(async (req: NextRequest) => {
  await requireRole("admin");
  const form = await req.formData();
  const folder = String(form.get("folder") || "");
  if (!FOLDERS.includes(folder as (typeof FOLDERS)[number])) throw new HttpError(400, "Unknown upload folder");
  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) throw new HttpError(400, "Choose at least one image");
  if (files.length > 30) throw new HttpError(400, "Upload at most 30 images at once");
  for (const f of files) if (!TYPES.includes(f.type) || f.size > MAX) throw new HttpError(400, `${f.name}: use JPG, PNG, WebP or SVG up to 8 MB`);

  const results = [];
  for (const f of files) {
    const r = await uploadBuffer(Buffer.from(await f.arrayBuffer()), { folder: `liigassa/${folder}` });
    results.push({ url: r.secure_url, width: r.width, height: r.height });
  }
  return NextResponse.json({ files: results });
});
