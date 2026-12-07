import type { Metadata } from "next";
import { getPublicPlayers, getSeasonAndTeams } from "@/lib/public/data";
import PlayersView from "./PlayersView";

export const metadata: Metadata = { title: "Players", description: "Every approved player in the Red Star Liigassa auction pool, with their official auction cards.", alternates: { canonical: "/players" } };
export const revalidate = 60;

export default async function PlayersPage() {
  let players: Awaited<ReturnType<typeof getPublicPlayers>> = [];
  let teams: Awaited<ReturnType<typeof getSeasonAndTeams>>["teams"] = [];
  try {
    [players, { teams }] = await Promise.all([getPublicPlayers(), getSeasonAndTeams()]);
  } catch (e) {
    console.error("players unavailable", (e as Error).message);
  }
  return <PlayersView players={players} teams={teams} />;
}
