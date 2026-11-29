/** Shared formatters — safe to use in both server and client components. */

/** ₹ amount in Indian grouping, or "—" when missing. */
export const inr = (n?: number | null) => (n == null ? "—" : `₹${n.toLocaleString("en-IN")}`);
