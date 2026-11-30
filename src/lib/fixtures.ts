import "server-only";
import { connectDB } from "@/lib/mongodb";
import { Stage, type IStage } from "@/models/League";
import { computeStandings, type StandingRow } from "@/lib/league";
import type { PublicMatch } from "@/lib/public/data";

export interface PublicStage {
  _id: string;
  name: string;
  order: number;
  format: "groups" | "knockout";
  legs: 1 | 2;
  qualifyPerGroup: number | null;
  groups: { _id: string; name: string; teamIds: string[] }[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function serializeStage(s: IStage | Record<string, any>): PublicStage {
  return {
    _id: String(s._id),
    name: s.name,
    order: s.order ?? 1,
    format: s.format,
    legs: (s.legs ?? 1) as 1 | 2,
    qualifyPerGroup: s.qualifyPerGroup ?? null,
    groups: (s.groups ?? []).map((g: { _id: unknown; name: string; teamIds: unknown[] }) => ({
      _id: String(g._id), name: g.name, teamIds: (g.teamIds ?? []).map(String),
    })),
  };
}

export async function getStages(seasonId: string): Promise<PublicStage[]> {
  await connectDB();
  const stages = await Stage.find({ seasonId }).sort({ order: 1, createdAt: 1 }).lean();
  return stages.map(serializeStage);
}

/** One table per group, from finished matches in that group. */
export function groupTables(stage: PublicStage, matches: PublicMatch[], names: Record<string, string> = {}) {
  return stage.groups.map((g) => ({
    group: g,
    rows: computeStandings(
      g.teamIds,
      matches.filter((m) => m.groupId === g._id && m.status === "ft"),
      names
    ) as StandingRow[],
  }));
}
