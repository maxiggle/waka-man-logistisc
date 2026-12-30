import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets the Capacitor rider shell load dev assets over the LAN.
  allowedDevOrigins: ["172.20.10.4"],
  turbopack: {
    root: __dirname,
  },
  async redirects() {
    return [
      {
        // The admin screens live on admin.wakaman.xyz (see src/proxy.ts).
        source: "/admin/:path*",
        has: [{ type: "host", value: "www\\.wakaman\\.xyz" }],
        // Not in the mobile app: it opens other addresses in the phone's
        // browser. These match its Android and iOS web views.
        missing: [
          { type: "header", key: "user-agent", value: ".*; wv\\).*" },
          { type: "header", key: "user-agent", value: ".*\\(iP(?:hone|ad|od).*Mobile/[0-9A-Za-z]+" },
        ],
        destination: "https://admin.wakaman.xyz/admin/:path*",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
