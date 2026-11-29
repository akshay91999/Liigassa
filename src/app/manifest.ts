import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Red Star Liigassa",
    short_name: "Liigassa",
    description: "Anthoor Football League: live auction, fixtures, scores and stats.",
    start_url: "/",
    display: "standalone",
    background_color: "#0b0b0b",
    theme_color: "#c8102e",
    icons: [
      { src: "/Ligassalogopng.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
