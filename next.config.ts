import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() { return [{source:"/sw.js",headers:[{key:"Cache-Control",value:"no-cache, no-store, must-revalidate"},{key:"Service-Worker-Allowed",value:"/"},{key:"Content-Type",value:"application/javascript; charset=utf-8"}]}]; },
  // Browser router memory only, never a shared cache of private merchant data.
  // Server Actions invalidate these pages whenever a mutation succeeds.
  experimental: {
    staleTimes: { dynamic: 30, static: 30 },
  },
};

export default nextConfig;
