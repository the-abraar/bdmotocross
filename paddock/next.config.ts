import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Member-only and sign-in pages stay out of search results.
  async headers() {
    return ["/login", "/settings", "/admin/:path*"].map((source) => ({
      source,
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
    }));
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
