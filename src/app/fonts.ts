import {
  Anton,
  Oswald,
  Inter,
  Rubik_Dirt,
  Permanent_Marker,
  Dancing_Script,
} from "next/font/google";

/** Poster headline face (numbers, big titles). */
export const anton = Anton({ subsets: ["latin"], weight: "400", variable: "--font-anton" });
/** Condensed sports UI face (labels, nav, chips). */
export const oswald = Oswald({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-oswald" });
/** Body copy. */
export const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
/** Distressed stamp face used on torn paper strips (matches last season's cards). */
export const rubikDirt = Rubik_Dirt({ subsets: ["latin"], weight: "400", variable: "--font-dirt" });
/** Hand-written scribble accents. */
export const marker = Permanent_Marker({ subsets: ["latin"], weight: "400", variable: "--font-marker" });
/** Liigassa script wordmark. */
export const dancing = Dancing_Script({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-script" });

export const fontVariables = [anton, oswald, inter, rubikDirt, marker, dancing]
  .map((f) => f.variable)
  .join(" ");
