import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/lib/auth";
import OwnerRoom from "./OwnerRoom";

export const metadata: Metadata = { title: "Owner auction room", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function OwnerAuctionPage() {
  const s = await getSession();
  if (!s || (s.role !== "owner" && s.role !== "admin")) redirect("/login?next=/owner/auction");
  return <OwnerRoom name={s.name} teamId={s.teamId ?? null} />;
}
