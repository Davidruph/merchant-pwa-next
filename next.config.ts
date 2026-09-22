import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() { return [{source:"/support/:path*",headers:[{key:"Cache-Control",value:"private, no-store"},{key:"Referrer-Policy",value:"no-referrer"}]},{source:"/admin/:path*",headers:[{key:"Cache-Control",value:"private, no-store"},{key:"Referrer-Policy",value:"no-referrer"}]},{source:"/api/admin/:path*",headers:[{key:"Cache-Control",value:"private, no-store"},{key:"Referrer-Policy",value:"no-referrer"}]},{source:"/:path*",headers:[{key:"X-Content-Type-Options",value:"nosniff"},{key:"Referrer-Policy",value:"strict-origin-when-cross-origin"},{key:"X-Frame-Options",value:"DENY"},{key:"Content-Security-Policy",value:"frame-ancestors 'none'; object-src 'none'; base-uri 'self'"}]},{source:"/o/:path*",headers:[{key:"Referrer-Policy",value:"no-referrer"},{key:"Cache-Control",value:"private, no-store"}]},{source:"/pay/:path*",headers:[{key:"Referrer-Policy",value:"no-referrer"},{key:"Cache-Control",value:"private, no-store"}]},{source:"/sw.js",headers:[{key:"Cache-Control",value:"no-cache, no-store, must-revalidate"},{key:"Service-Worker-Allowed",value:"/"},{key:"Content-Type",value:"application/javascript; charset=utf-8"}]}]; },
  // Browser router memory only, never a shared cache of private merchant data.
  // Server Actions invalidate these pages whenever a mutation succeeds.
  experimental: {
    staleTimes: { dynamic: 30, static: 30 },
  },
};

export default nextConfig;
