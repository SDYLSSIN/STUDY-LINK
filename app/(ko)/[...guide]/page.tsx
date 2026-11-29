import { notFound } from "next/navigation";
import Image from "next/image";
import { Examples, getExamples, GuideLinks, StructuredData } from "../../learning-content";
import { guides, guidePaths, publicBase, overlayDownload, type GuidePath } from "../../learning-routes";
import { guideMetadata, guideUrl } from "../../seo";

type Props = { params: Promise<{ guide: string[] }> };
export const dynamicParams = false;

export function generateStaticParams() {
  return guidePaths.map(path => ({ guide: path.slice(1).split("/") }));
}

function resolveGuide(segments: string[]) {
  const path = ("/" + segments.join("/")) as GuidePath;
  if (!Object.hasOwn(guides, path)) notFound();
  return path;
}

export async function generateMetadata({ params }: Props) {
  return guideMetadata(resolveGuide((await params).guide));
}

export default async function Page({ params }: Props) {
  const path = resolveGuide((await params).guide);
  const guide = guides[path];
  const data = "subject" in guide ? getExamples(guide.subject) : undefined;
  const scope = "scope" in guide ? guide.scope : "";
  const examples = data?.cards.filter(card => !scope || card.group === scope).slice(0, 5);
  const chapters = "chapters" in guide ? data?.chapters?.filter(chapter =>
    chapter.Number >= guide.chapters[0] && chapter.Number <= guide.chapters[1]) : undefined;
  const home = publicBase + "/";
  const studyUrl = "subject" in guide ? home + "?" + new URLSearchParams({
    study: guide.subject, ...(scope ? { scope } : {}),
  }).toString() : undefined;

  return <>
    <header className="site-header"><div className="shell header-row">
      <a className="brand" href={home}><span aria-hidden="true">SL</span> STUDY-LINK</a>
      <a href={home}>학습 홈</a>
    </div></header>
    <main className="shell guide-page">
      <StructuredData url={guideUrl(path)} title={guide.title} description={guide.intro}
        resource={path !== "/lol-study"} application={path === "/lol-study"} />
      <h1>{guide.title}</h1>
      <p className="guide-intro">{guide.intro}</p>
      {studyUrl ? <a className="guide-action" href={studyUrl}>이 범위의 카드 학습 시작</a> :
        <a className="guide-action" href={overlayDownload}>Windows 앱 설치 파일 보기</a>}
      {guide.sections.map(([heading, copy]) => <section key={heading} className="guide-section">
        <h2>{heading}</h2><p>{copy}</p>
      </section>)}
      {path === "/custom" && <figure className="guide-figure">
        <Image src={publicBase + "/images/custom-txt-settings.png"} width={1046} height={753} unoptimized
          alt="커스텀 자료의 TXT 파일 선택, 페이지 편집, 내용 저장 버튼이 있는 Windows 설정 화면" />
        <figcaption>Windows 앱의 커스텀 자료 편집 화면</figcaption>
      </figure>}
      {chapters && <section className="guide-section">
        <h2>{scope} 시대별 핵심 요약</h2>
        {chapters.map(chapter => <div key={chapter.Number}>
          <h3>{chapter.Title}</h3><p>{chapter.Overview}</p><p>{chapter.Sections[0]?.Text}</p>
        </div>)}
      </section>}
      {examples && examples.length > 0 && <section className="guide-section">
        <h2>{"subject" in guide && guide.subject === "history" ? "한능검 학습 카드 예제" : "뜻과 읽기 예제"}</h2>
        <Examples cards={examples} language={"subject" in guide ? ({ history: "ko", toeic: "en", jlpt: "ja" })[guide.subject] : undefined} />
      </section>}
      <nav className="guide-section" aria-label="관련 학습 안내"><h2>함께 보면 좋은 학습 안내</h2><GuideLinks paths={guide.related} /></nav>
    </main>
  </>;
}
