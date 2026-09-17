import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Browser router memory only, never a shared cache of private merchant data.
  // Server Actions invalidate these pages whenever a mutation succeeds.
  experimental: {
    staleTimes: { dynamic: 30, static: 30 },
  },
};

export default nextConfig;
