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
  // Vercel does not resize pictures for a project of several services yet. Ours are small WebP files already.
  images: { unoptimized: true },
  experimental: { optimizePackageImports: ["@phosphor-icons/react"] },
} satisfies NextConfig;
