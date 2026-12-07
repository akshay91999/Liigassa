import type { Metadata } from "next";
import { getHomeData } from "@/lib/public/data";
import HomeView from "@/Components/home/HomeView";

export const revalidate = 60;
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  let data: Awaited<ReturnType<typeof getHomeData>> | null = null;
  try {
    data = await getHomeData();
  } catch (e) {
    // DB unreachable (e.g. at build time): render the static shell; ISR fills it in.
    console.error("home data unavailable", (e as Error).message);
  }
  return <HomeView data={data} />;
}
