import type { NextConfig } from "next";

export default {
  experimental: { optimizePackageImports: ["@phosphor-icons/react"] },
} satisfies NextConfig;
