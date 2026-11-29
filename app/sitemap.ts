import type { MetadataRoute } from "next";
import { guideUrl, urls } from "./seo";
import { guidePaths } from "./learning-routes";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return [...Object.values(urls), ...guidePaths.map(guideUrl)].map(url => ({ url }));
}
