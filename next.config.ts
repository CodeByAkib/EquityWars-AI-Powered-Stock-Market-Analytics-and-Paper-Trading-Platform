import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  eslint: {
      ignoreDuringBuilds: true,
  },
  typescript: {
      ignoreBuildErrors: true
  },
  experimental: {
    serverActions: {
      allowedOrigins: ["localhost:3000", "192.168.*.*:3000", "192.168.1.33:3000"],
    },
  },
};

export default nextConfig;
