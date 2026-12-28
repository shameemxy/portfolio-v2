import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false, agentFeedback: false },
  devIndicators: false,
  poweredByHeader: false,
  images: {
    formats: ["image/webp"],
    qualities: [75, 88],
    deviceSizes: [390, 640, 828, 1080, 1280, 1600, 2000],
  },
};

export default nextConfig;
