import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { connectDB } from "@/lib/mongodb";
import { getSession } from "@/lib/auth";
import Player from "@/models/Player";
import { Team } from "@/models/League";
import { adminPlayer } from "@/lib/serialize";
import MyCard from "./MyCard";

export const metadata: Metadata = { title: "My registration", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function MePage() {
  const s = await getSession();
  if (!s || s.role !== "player") redirect("/login?next=/me");
  await connectDB();
  const p = await Player.findOne({ _id: s.playerId, userId: s.sub }).lean();
  if (!p) redirect("/register");
  const team = p.teamId ? await Team.findById(p.teamId).select("name crest").lean() : null;
  const { email: _e, phone: _ph, ...player } = adminPlayer(p);
  return <MyCard player={player} teamName={team?.name ?? null} />;
}
