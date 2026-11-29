import { StudyPage } from "@/_pages/study";
import { editionMetadata } from "../seo";

export const metadata = editionMetadata("ja");

export default function Page() {
  return <StudyPage japaneseEdition />;
}
