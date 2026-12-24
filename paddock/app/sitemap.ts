import type { MetadataRoute } from "next";

// Member profiles (/u/*) are left out on purpose: listing members (some are juniors) is the club's call.
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/feed"].map((path) => ({ url: `https://paddock.bdmotocross.com${path}` }));
}
