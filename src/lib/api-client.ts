"use client";

export class ApiError extends Error {
  constructor(message: string, public status: number, public fieldErrors?: Record<string, string[]>) {
    super(message);
  }
}

/**
 * Reads a JSON body, tolerating empty/HTML responses (crashed or timed-out functions,
 * Vercel's 413 "payload too large" page) by returning an `{ error }` object instead of throwing.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function readJson(res: Response): Promise<any> {
  const text = await res.text().catch(() => "");
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return {};
  }
}

export function statusMessage(status: number) {
  if (status === 413) return "That upload is too large. Try a smaller photo.";
  if (status === 504) return "The server took too long to respond. Try again.";
  if (status >= 500) return `The server hit an error (${status}). Try again in a moment.`;
  return "Something went wrong. Try again.";
}

/** Event fired after a successful change, so <RouterFresh /> can drop the stale page cache. */
export const MUTATED_EVENT = "lg:mutated";
export function notifyMutated() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(MUTATED_EVENT));
}

/** JSON fetch that throws ApiError with the server's friendly message. */
export async function api<T = unknown>(url: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(url, {
    method: init.method ?? (init.body ? "POST" : "GET"),
    headers: init.body ? { "Content-Type": "application/json" } : undefined,
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const data = await readJson(res);
  if (!res.ok) throw new ApiError(data.error ?? statusMessage(res.status), res.status, data.fieldErrors);
  if ((init.method ?? (init.body ? "POST" : "GET")) !== "GET") notifyMutated();
  return data as T;
}

export { inr } from "./format";
