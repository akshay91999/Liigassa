import "server-only";
import { News, Album } from "@/models/Content";
import { slugify } from "@/lib/validation/admin";

async function uniqueSlug(model: { exists: (q: { slug: string }) => PromiseLike<unknown> }, base: string, currentSlug?: string) {
  const root = slugify(base) || "post";
  if (currentSlug && currentSlug.startsWith(root)) return currentSlug;
  let slug = root;
  for (let i = 2; await model.exists({ slug }); i++) slug = `${root}-${i}`;
  return slug;
}

export async function newsBeforeSave(d: { title: string; published: boolean; cover?: string }, existing?: Record<string, unknown>) {
  return {
    ...d,
    cover: d.cover || undefined,
    slug: await uniqueSlug(News, d.title, existing?.slug as string | undefined),
    publishedAt: d.published ? (existing?.publishedAt ?? new Date()) : undefined,
    authorName: "Liigassa",
  };
}

export async function albumBeforeSave(d: { title: string }, existing?: Record<string, unknown>) {
  return { ...d, slug: await uniqueSlug(Album, d.title, existing?.slug as string | undefined) };
}
