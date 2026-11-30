import "server-only";
import { revalidatePath } from "next/cache";

/** Refresh the cached public league pages right after an admin change (instead of waiting for the timer). */
export function refreshLeaguePages() {
  for (const p of ["/", "/fixtures", "/standings", "/stats", "/teams"]) {
    try {
      revalidatePath(p);
    } catch {
      /* outside a request (e.g. tests): nothing to refresh */
    }
  }
}

export function refreshGalleryPages() {
  for (const p of ["/", "/gallery"]) {
    try {
      revalidatePath(p);
    } catch {
      /* noop */
    }
  }
}
