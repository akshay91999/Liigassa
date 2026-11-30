import "server-only";
import { revalidatePath } from "next/cache";

/**
 * Drop every cached public page (home, players, /players/[id], teams, /teams/[slug], news, gallery,
 * fixtures, standings, stats…) so the next visit shows the change straight away instead of
 * waiting for each page's revalidate timer. Pages rebuild lazily, on their next visit.
 */
export function refreshPublicPages() {
  try {
    revalidatePath("/", "layout");
  } catch {
    /* outside a request (e.g. tests): nothing to refresh */
  }
}

/** Kept for existing callers; both now refresh the whole public site. */
export const refreshLeaguePages = refreshPublicPages;
export const refreshGalleryPages = refreshPublicPages;
