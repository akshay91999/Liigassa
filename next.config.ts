import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The share-image route reads the logo from disk; make sure it ships with the function.
  outputFileTracingIncludes: { "/api/og/player/[id]": ["./public/Ligassalogopng.png"], "/opengraph-image": ["./public/Ligassalogopng.png"] },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com", pathname: "/**" }],
  },
  async redirects() {
    return [{ source: "/previousseason", destination: "/gallery", permanent: true }];
  },
  async headers() {
    return [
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
