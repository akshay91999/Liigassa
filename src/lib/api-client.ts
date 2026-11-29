"use client";

export class ApiError extends Error {
  constructor(message: string, public status: number, public fieldErrors?: Record<string, string[]>) {
    super(message);
  }
}

/** JSON fetch that throws ApiError with the server's friendly message. */
export async function api<T = unknown>(url: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(url, {
    method: init.method ?? (init.body ? "POST" : "GET"),
    headers: init.body ? { "Content-Type": "application/json" } : undefined,
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? "Something went wrong. Try again.", res.status, data.fieldErrors);
  return data as T;
}

export const inr = (n?: number | null) => (n == null ? "—" : `₹${n.toLocaleString("en-IN")}`);
