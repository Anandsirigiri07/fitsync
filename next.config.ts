import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep server-only packages cleanly bundled for Node.js runtime
  serverExternalPackages: ["@neondatabase/serverless", "@google/genai"],
};

export default nextConfig;
