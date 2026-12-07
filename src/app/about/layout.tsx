import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About",
  description: "The story of Liigassa: Anthoor's football league since 2025, organised by Red Star Thaliyil (est. 1978).",
  alternates: { canonical: "/about" },
};

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
