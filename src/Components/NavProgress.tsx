"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Thin crimson-to-gold bar at the top of the page while the next page loads.
 * Starts when an internal link is clicked and finishes when the new URL renders,
 * so even pages that are served instantly from cache get a quick, tidy flash.
 */
export default function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [width, setWidth] = useState<number | null>(null);
  const timers = useRef<number[]>([]);

  const clear = () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; };

  // Finish whenever the URL actually changes.
  useEffect(() => {
    clear();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reacting to a navigation that just finished
    setWidth((w) => (w === null ? null : 100));
    timers.current.push(window.setTimeout(() => setWidth(null), 260));
    return clear;
  }, [pathname, search]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const href = a.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      clear();
      setWidth(8);
      // Creep towards 90% so a slow page still looks alive; the real finish jumps to 100%.
      [[120, 30], [400, 55], [900, 72], [1800, 84], [3500, 90]].forEach(([ms, w]) =>
        timers.current.push(window.setTimeout(() => setWidth((cur) => (cur === null ? null : Math.max(cur, w))), ms)));
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  if (width === null) return null;
  return (
    <div
      className="nav-progress"
      role="progressbar"
      aria-label="Loading page"
      aria-valuenow={Math.round(width)}
      style={{ width: `${width}%`, opacity: width >= 100 ? 0 : 1, transition: "width 300ms ease-out, opacity 250ms ease 120ms" }}
    />
  );
}
