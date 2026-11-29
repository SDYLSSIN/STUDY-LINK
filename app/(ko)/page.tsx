import { StudyPage } from "@/_pages/study";
import { StructuredData } from "../learning-content";
import { editionMetadata, editions, urls } from "../seo";

export const metadata = editionMetadata("ko");

export default function Page() {
  return <StudyPage editionUrls={urls}>
    <StructuredData url={urls.ko} {...editions.ko} home />
  </StudyPage>;
}
