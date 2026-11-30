import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["puppeteer-core"],
  async rewrites() {
    return [
      {
        source: "/manifest.json",
        destination: "/api/manifest",
      },
      {
        source: "/manifest.webmanifest",
        destination: "/api/manifest",
      },
      {
        source: "/sw.js",
        destination: "/api/sw",
      },
    ];
  },
};

export default nextConfig;
