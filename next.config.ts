import type { NextConfig } from "next";

export default {
  poweredByHeader: false,
  // No other site learns which page a visitor came from. What a page may load is in proxy.ts.
  headers: async () => [
    {
      source: "/(.*)",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "same-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
      ],
    },
  ],
  // Vercel does not resize pictures for a project of several services yet. Ours are small WebP files already.
  images: { unoptimized: true },
  experimental: { optimizePackageImports: ["@phosphor-icons/react"] },
} satisfies NextConfig;
