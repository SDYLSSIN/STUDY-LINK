import { readFileSync } from "node:fs";
import { join } from "node:path";
import { guideHref, guides, type GuidePath } from "./learning-routes";
import { site } from "./seo";

type Example = { id: string; group: string; prompt: string; answer: string; hint?: string; detail?: string };
type Chapter = { Number: number; Title: string; Overview: string; Sections: { Title: string; Text: string }[] };

export function getExamples(subject: string) {
  return JSON.parse(readFileSync(join(process.cwd(), "public", "data", subject + ".json"), "utf8")) as {
    cards: Example[]; chapters?: Chapter[];
  };
}

export function Examples({ cards, language }: { cards: Example[]; language?: string }) {
  return <dl className="guide-examples">
    {cards.map(card => <div key={card.id}>
      <dt><span lang={language}>{card.prompt}</span>{card.hint && <small lang="ja">{card.hint}</small>}</dt>
      <dd>{card.answer}{card.detail && <p>{card.detail}</p>}</dd>
    </div>)}
  </dl>;
}

export function GuideLinks({ paths }: { paths: readonly GuidePath[] }) {
  return <ul className="guide-links">{paths.map(path =>
    <li key={path}><a href={guideHref(path)}>{guides[path].title}</a></li>)}</ul>;
}

export function StructuredData({url, title, description, language = "ko", resource, application, home}: {
  url: string; title: string; description: string; language?: "ko" | "ja"; resource?: boolean; application?: boolean; home?: boolean;
}) {
  const websiteId = site + "/#website";
  const pageId = url + "#page";
  const itemId = url + "#resource";
  const graph = [
    ...(home ? [{ "@type": "WebSite", "@id": websiteId, name: "STUDY-LINK", url: site + "/", inLanguage: ["ko", "ja"] }] : []),
    { "@type": "WebPage", "@id": pageId, url, name: title, description, inLanguage: language, isPartOf: { "@id": websiteId },
      ...(resource || application ? { mainEntity: { "@id": itemId } } : {}) },
    ...(resource ? [{ "@type": "LearningResource", "@id": itemId, url, name: title, description, inLanguage: language,
      isAccessibleForFree: true, learningResourceType: "학습 안내 및 예제" }] : []),
    ...(application ? [{ "@type": "SoftwareApplication", "@id": itemId, url, name: "LOL.HISTORY", description,
      applicationCategory: "EducationalApplication", operatingSystem: "Windows",
      offers: { "@type": "Offer", price: 0, priceCurrency: "KRW" } }] : []),
  ];
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
