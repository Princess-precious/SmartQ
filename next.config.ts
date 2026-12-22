import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // The idle badge covers the student control bar; errors still appear.
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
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
