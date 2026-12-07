import { Anton, Oswald, Inter, Permanent_Marker, Dancing_Script } from "next/font/google";
import localFont from "next/font/local";

/** Poster headline face (numbers, big titles). */
export const anton = Anton({ subsets: ["latin"], weight: "400", variable: "--font-anton" });
/** Condensed sports UI face (labels, nav, chips). */
export const oswald = Oswald({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-oswald" });
/** Body copy. */
export const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
/** Distressed stamp face used on torn paper strips (matches last season's cards). */
// Self-hosted capitals-only cut (A–Z, 0–9, punctuation, ₹ ★): every use is uppercase, and the full
// Google file is ~300 KB because each distressed glyph is heavy. Lowercase falls back to Anton.
export const rubikDirt = localFont({
  src: "../fonts/rubik-dirt-caps.woff2",
  weight: "400",
  display: "swap",
  variable: "--font-dirt",
  fallback: ["Anton", "Impact", "sans-serif"],
});
/** Hand-written scribble accents. */
export const marker = Permanent_Marker({ subsets: ["latin"], weight: "400", variable: "--font-marker", preload: false });
/** Liigassa script wordmark. */
export const dancing = Dancing_Script({ subsets: ["latin"], weight: ["700"], variable: "--font-script", preload: false });

export const fontVariables = [anton, oswald, inter, rubikDirt, marker, dancing]
  .map((f) => f.variable)
  .join(" ");
