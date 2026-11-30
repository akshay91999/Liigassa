/**
 * Ask Cloudinary for a right-sized, modern-format copy of an uploaded image
 * (WebP/AVIF where the browser supports it, transparency kept).
 * Non-Cloudinary URLs and URLs that already carry transformations are returned unchanged.
 */
export function cld(url: string | null | undefined, width: number): string {
  if (!url) return "";
  const m = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.*)$/.exec(url);
  if (!m) return url;
  const rest = m[2];
  // Already transformed (first path segment holds comma/underscore params rather than the v123 version).
  const first = rest.split("/")[0];
  if (!/^v\d+$/.test(first) && /[a-z]_[^/]*/.test(first) && rest.includes("/")) return url;
  return `${m[1]}f_auto,q_auto,c_limit,w_${width}/${rest}`;
}
