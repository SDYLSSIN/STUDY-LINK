import { StudyPage } from "@/_pages/study";
import { editionMetadata, editions, urls } from "../seo";
import { Examples, getExamples, StructuredData } from "../learning-content";

export const metadata = editionMetadata("ja");

export default function Page() {
  const examples = getExamples("korean").cards.filter(card => card.group === "旅行会話").slice(0, 4);
  return <StudyPage japaneseEdition editionUrls={urls}>
    <StructuredData url={urls.ja} {...editions.ja} language="ja" resource />
    <section className="guide-section">
      <h2>日本語で韓国語を勉強する</h2>
      <p>ハングルの単語や日常会話を、日本語の意味とカタカナの読み方で確認できます。ハングル、日本語訳、ひらがな・カタカナでカードを検索できます。</p>
      <h3>韓国旅行で使う会話</h3>
      <Examples cards={examples} language="ko" />
    </section>
  </StudyPage>;
}
