"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { MUTATED_EVENT } from "@/lib/api-client";

/**
 * Next keeps pages you've already opened in memory for a few minutes. After a save or delete,
 * this drops that copy and re-renders the current page, so every page you open next shows the change.
 */
export default function RouterFresh() {
  const router = useRouter();
  useEffect(() => {
    let t: number | undefined;
    const onChange = () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => router.refresh(), 150); // a bulk action fires several requests; refresh once
    };
    window.addEventListener(MUTATED_EVENT, onChange);
    return () => { window.removeEventListener(MUTATED_EVENT, onChange); window.clearTimeout(t); };
  }, [router]);
  return null;
}
