import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
  },
  devIndicators: false,
  output: "export",
  images: { unoptimized: true },
};

export default nextConfig;
