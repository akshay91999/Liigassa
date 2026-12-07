import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The share-image route reads the logo from disk; make sure it ships with the function.
  outputFileTracingIncludes: { "/api/og/player/[id]": ["./public/Ligassalogopng.png"], "/opengraph-image": ["./public/Ligassalogopng.png"] },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com", pathname: "/**" }],
    // AVIF first (smallest), WebP fallback; resized copies are cached for 30 days.
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    deviceSizes: [384, 640, 828, 1080, 1280, 1600, 1920],
  },
  // Only bundle the icons/components each page actually uses.
  experimental: { optimizePackageImports: ["lucide-react", "framer-motion", "radix-ui"] },
  async redirects() {
    return [{ source: "/previousseason", destination: "/gallery", permanent: true }];
  },
  async headers() {
    return [
      // Bundled photos, crests and the logo rarely change: let browsers and the CDN keep them.
      {
        source: "/:dir(previousseason|teams)/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
      {
        source: "/Ligassalogopng.png",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
