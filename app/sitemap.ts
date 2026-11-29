import type { MetadataRoute } from "next";
import { urls } from "./seo";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return Object.values(urls).map(url => ({ url }));
}
