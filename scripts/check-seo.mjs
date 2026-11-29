import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const guides = [
  "korean-history", "korean-history/goryeo", "korean-history/joseon", "toeic",
  "jlpt", "jlpt/n2", "jlpt/n3", "lol-study", "custom",
];

if (process.argv.includes("--paths")) {
  console.log(guides.join("\n"));
} else {
  const host = new URL(process.env.STUDY_LINK_SITE_URL || "https://d3ohnwj8w5a11y.cloudfront.net").origin;
  const sitemap = readFileSync("out/sitemap.xml", "utf8");
  const robots = readFileSync("out/robots.txt", "utf8");
  assert.ok(robots.includes(`Sitemap: ${host}/sitemap.xml`));
  assert.ok(robots.includes("Allow: /"));
  const titles = new Set();

  for (const path of ["", "ja", ...guides]) {
    const html = readFileSync(`out/${path ? path + "/" : ""}index.html`, "utf8");
    const url = host + "/" + (path === "ja" ? "ja/index.html" : path ? path + "/" : "");
    const lang = path === "ja" ? "ja" : "ko";
    const title = html.match(/<title>(.+?)<\/title>/)?.[1];
    assert.ok(title && !titles.has(title), `Missing or duplicated title on ${url}`);
    titles.add(title);
    assert.equal((html.match(/<h1\b/g) ?? []).length, 1, url);
    for (const tag of [
      `<html lang="${lang}"`, `rel="canonical" href="${url}"`, 'name="description"',
      'property="og:title"', 'name="twitter:card"', 'name="robots" content="index, follow"',
    ]) assert.ok(html.includes(tag), `${url}: missing ${tag}`);
    assert.ok(sitemap.includes(`<loc>${url}</loc>`), url);

    const raw = html.match(/<script type="application\/ld\+json">(.+?)<\/script>/s)?.[1];
    assert.ok(raw, url);
    const graph = JSON.parse(raw)["@graph"];
    assert.ok(graph.some(item => item["@type"] === "WebPage" && item.url === url));
    const type = !path ? "WebSite" : path === "lol-study" ? "SoftwareApplication" : "LearningResource";
    assert.ok(graph.some(item => item["@type"] === type), url);

    if (path && !["custom", "lol-study"].includes(path)) assert.ok(html.includes("<dt"), `No rendered learning samples at ${url}`);
    if (!path && process.env.GOOGLE_SITE_VERIFICATION?.trim()) assert.ok(html.includes('name="google-site-verification"'));
  }
  console.log(`Verified ${titles.size} static pages, canonical URLs, metadata, structured data, robots and sitemap`);
}
