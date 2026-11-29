import { notFound } from "next/navigation";
import { Types } from "mongoose";
import { connectDB } from "@/lib/mongodb";
import Player from "@/models/Player";
import { adminPlayer } from "@/lib/serialize";
import CardStudio from "./CardStudio";

export default async function PlayerStudioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) notFound();
  await connectDB();
  const p = await Player.findById(id).lean();
  if (!p) notFound();
  return <CardStudio initial={adminPlayer(p)} />;
}
