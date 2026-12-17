// FILE PATH: next.config.ts
import type { NextConfig } from "next";

/**
 * Two optional env values (both go in .env.local or on your host):
 *
 *  NEXT_PUBLIC_API_URL  where the API lives, e.g. https://api.yourbrand.com. Empty = same address as the website.
 *                       Used by the website pages (lib/api.ts). Pictures uploaded to the server are loaded from there.
 *  CORS_ORIGIN          set this on the API server ONLY when the website is on a different address, e.g.
 *                       CORS_ORIGIN=https://www.yourbrand.com   (one address only).
 *                       It lets that website call this API from the browser.
 *
 * Both are read when the site is built, so build / deploy again after changing them.
 */
const apiUrl = (process.env.NEXT_PUBLIC_API_URL ?? "").trim().replace(/\/+$/, "");
const corsOrigin = (process.env.CORS_ORIGIN ?? "").trim().replace(/\/+$/, "");

// next/image may only load pictures from other addresses that are listed here
const apiImagePattern = (() => {
  if (!apiUrl) return [];
  try {
    const u = new URL(apiUrl);
    return [
      {
        protocol: u.protocol.replace(":", "") as "http" | "https",
        hostname: u.hostname,
        port: u.port,
        pathname: "/api/images/**",
      },
    ];
  } catch {
    return [];
  }
})();

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  images: {
    qualities: [75, 85], // Hero uses quality 85, everything else the default 75
    remotePatterns: apiImagePattern,
    dangerouslyAllowLocalIP: process.env.NODE_ENV !== "production", // lets local testing load pictures from localhost:PORT
  },
  partialPrefetching: true,
  async redirects() {
    return [
      // /admin par koi page nahi hai, seedha dashboard par bhejo
      { source: "/admin", destination: "/admin/dashboard", permanent: false },
    ];
  },
  async headers() {
    if (!corsOrigin) return []; // same address for site and API: no CORS needed
    return [
      {
        source: "/api/:path*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: corsOrigin },
          { key: "Access-Control-Allow-Methods", value: "GET,POST,PUT,PATCH,DELETE,OPTIONS" },
          { key: "Access-Control-Allow-Headers", value: "Content-Type, Authorization" },
          { key: "Access-Control-Max-Age", value: "86400" },
          { key: "Vary", value: "Origin" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;