import { StudyPage } from "@/_pages/study";
import { GuideLinks, StructuredData } from "../learning-content";
import { guidePaths } from "../learning-routes";
import { editionMetadata, editions, urls } from "../seo";

export const metadata = editionMetadata("ko");

export default function Page() {
  return <StudyPage editionUrls={urls}>
    <StructuredData url={urls.ko} {...editions.ko} home />
    <nav className="guide-section" aria-label="과목별 학습 안내">
      <h2>과목별 학습 안내</h2>
      <GuideLinks paths={guidePaths} />
    </nav>
  </StudyPage>;
}
