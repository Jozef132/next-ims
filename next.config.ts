import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["mongodb", "cheerio"],
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
