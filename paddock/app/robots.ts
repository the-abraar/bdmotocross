import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    // /login stays crawlable so its X-Robots-Tag noindex (next.config.ts) can be read.
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/settings"] },
    sitemap: "https://paddock.bdmotocross.com/sitemap.xml",
  };
}
