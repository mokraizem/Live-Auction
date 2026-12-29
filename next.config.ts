import type { NextConfig } from "next";

export default {
  poweredByHeader: false,
  // No other site may put ours in a frame, or learn which page a visitor came from.
  headers: async () => [
    {
      source: "/(.*)",
      headers: [
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "same-origin" },
      ],
    },
  ],
  experimental: { optimizePackageImports: ["@phosphor-icons/react"] },
} satisfies NextConfig;
