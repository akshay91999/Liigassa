import { notFound } from "next/navigation";
import { Types } from "mongoose";
import { connectDB } from "@/lib/mongodb";
import Player from "@/models/Player";
import { Team } from "@/models/League";
import { adminPlayer } from "@/lib/serialize";
import CardStudio from "./CardStudio";

export default async function PlayerStudioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) notFound();
  await connectDB();
  const p = await Player.findById(id).lean();
  if (!p) notFound();
  const team = p.teamId ? await Team.findById(p.teamId).select("name primaryColor").lean() : null;
  return <CardStudio initial={adminPlayer(p)} team={team ? { name: team.name, primaryColor: team.primaryColor } : null} />;
}
