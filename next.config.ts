import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: "/tmp/auth-a2a-next",
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
