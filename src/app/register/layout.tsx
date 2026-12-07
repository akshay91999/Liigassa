import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Register as a player",
  description: "Sign up for the Red Star Liigassa player auction: upload a photo and get your official auction card.",
  alternates: { canonical: "/register" },
};

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return children;
}
