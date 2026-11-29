# STUDY-LINK 검색 최적화 및 배포

## 점검 결과

- Next.js App Router의 정적 내보내기를 사용합니다. 주 학습 화면에서 과목, 범위, 시험을 버튼으로 골랐고, 카드와 이론은 JavaScript로 JSON을 내려받은 뒤 표시했습니다. 기존 두 언어판은 별도 주소와 사이트맵이 있었으나 과목과 급수별로 수집할 주소, 첫 HTML의 학습 예제, 검색 콘솔 인증 설정, 구조화 데이터가 없었습니다.
- CloudFront는 비공개 S3 버킷의 일반 오리진을 읽습니다. 기본 루트 객체는 사이트 최상위에 적용되므로, 중첩 경로에는 해당 S3 키가 필요합니다. 기존 일본어 주소 `/ja/index.html`은 그대로 사용합니다.
- GitHub Pages도 같은 빌드를 사용하지만 `/STUDY-LINK` 하위에 있습니다. 두 호스트의 중복을 줄이기 위해 메타데이터와 사이트맵에는 AWS 공개 주소를 대표 주소로 지정합니다.

## 변경 파일

| 파일 | 내용 |
| --- | --- |
| `app/learning-routes.ts` | 9개 안내 페이지의 고유 제목, 설명, 학습 방법, 관련 링크 |
| `app/(ko)/[...guide]/page.tsx` | 과목·시대·급수별 정적 페이지, 기존 예제와 이론, 오버레이 및 커스텀 사용법 |
| `app/learning-content.tsx` | 빌드 시 기존 학습 자료 읽기, HTML 예제, 관련 링크, JSON-LD |
| `app/(ko)/page.tsx`, `app/ja/page.tsx` | 과목별 링크와 일본어로 읽을 수 있는 한국어 학습 예제 |
| `app/seo.ts`, `app/sitemap.ts` | 제목, 설명, canonical, Open Graph, Twitter Card, robots 메타 태그, 인증 변수, 11개 URL 사이트맵 |
| `app/study.css`, `public/images/custom-txt-settings.png` | 모바일 텍스트 줄바꿈, 큰 링크 클릭 영역, 크기와 대체 텍스트가 지정된 지연 로드 이미지 |
| `src/_pages/study/study-page.tsx` | 안내 페이지에서 해당 과목·범위 열기, 기존 쿠키에서 해당 카드 복원 |
| `.github/workflows/aws-deploy.yml`, `.github/workflows/pages.yml` | 정적 검증, AWS의 확장자 없는 경로 업로드, 인증 변수 연결 |
| `scripts/check-seo.mjs` | 정적 HTML 제목, 메타데이터, H1, canonical, 사이트맵, 구조화 데이터 검증 |
| `README.md`, `SEO.md` | 점검 결과, 배포 및 검색 콘솔 사용법 |

기존 학습 자료와 저장 형식은 유지합니다. 고려·조선의 장별 요약과 단어 예제는 기존 데이터에서 빌드 시 가져옵니다. 커스텀 자료 페이지에서 Windows 오버레이의 입력·저장 방법을 안내합니다. 화면에서 확인 가능한 범위에만 WebSite, WebPage, LearningResource, SoftwareApplication을 적용했습니다.

## AWS S3 및 CloudFront 배포

1. GitHub의 `main` 브랜치에 푸시하거나 **Actions → Deploy STUDY-LINK to AWS → Run workflow**를 실행합니다.
2. 기존 GitHub Actions 변수 `AWS_ROLE_ARN`, `AWS_REGION`, `AWS_S3_BUCKET`, `AWS_CLOUDFRONT_DISTRIBUTION_ID`를 사용합니다. S3 공개 차단과 CloudFront 오리진 액세스 제어는 유지합니다.
3. 워크플로가 정적 내보내기를 검사한 후 S3에 올립니다. 각 안내 페이지는 `out/경로/index.html`을 바탕으로, 끝에 슬래시가 있는 키와 없는 키에 모두 HTML로 업로드합니다. 사이트맵과 canonical은 슬래시가 있는 주소를 사용합니다. 두 형태 모두 서버나 리라이트 설정 없이 직접 열 수 있습니다.
4. 워크플로가 CloudFront의 `/*` 캐시를 무효화합니다. AWS 콘솔에서 수동으로 처리할 때는 **CloudFront → 배포 → 무효화 → 무효화 생성**에서 `/*`를 입력하세요. 운영 주소에서 홈페이지, 중첩 경로, `robots.txt`, `sitemap.xml`의 HTTP 응답을 확인합니다.

[AWS S3 객체 업로드 문서](https://docs.aws.amazon.com/cli/latest/reference/s3api/put-object.html)

## Google Search Console 등록

1. [Google Search Console](https://search.google.com/search-console)에서 **속성 추가 → URL 접두어**를 열고 `https://d3ohnwj8w5a11y.cloudfront.net/`을 입력합니다.
2. 인증 방법 **HTML 태그**의 `content` 값만 복사합니다. GitHub 저장소의 **Settings → Secrets and variables → Actions → Variables**에서 `GOOGLE_SITE_VERIFICATION`을 만들고 이 값을 저장합니다. AWS 워크플로를 다시 실행하면 한국어 홈의 HTML에 인증 태그가 생성됩니다.
3. 배포 후 Search Console의 **확인**을 누릅니다. 속성 인증이 완료되면 **Sitemaps**에서 `sitemap.xml`을 제출합니다.
4. **URL 검사**에서 홈과 주요 안내 페이지의 대표 URL을 검사한 뒤 원하는 페이지의 **색인 생성 요청**을 누르세요. 이후 페이지 색인 생성 보고서와 실적 보고서에서 확인할 수 있습니다.

[소유권 확인 공식 문서](https://support.google.com/webmasters/answer/9008080) · [색인 요청 공식 문서](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl)

## 일본어 검색과 Yahoo

일본어판은 일본어 제목·설명, `lang="ja"`, 일본어로 읽을 수 있는 한국어 공부 예제를 첫 HTML에 포함합니다. 앱 내 카드 검색은 일본어 뜻, 히라가나와 가타카나를 지원합니다. 한국어판과 일본어판은 서로 다른 학습 콘텐츠를 제공하므로 번역본으로 표시하지 않고 개별 canonical과 사이트맵 항목을 사용합니다.

Yahoo! JAPAN은 웹 검색에 Google 검색 기술을 채택했다고 밝혔습니다. 일본어판도 Google에 함께 등록하고 Yahoo! JAPAN에서 실제 노출을 확인하세요. 다른 검색 경로를 위해 [Bing Webmaster Tools](https://www.bing.com/webmasters/)에도 같은 사이트맵을 제출할 수 있습니다.

[Yahoo! JAPAN 공식 발표](https://www.lycorp.co.jp/news/archive/Y/ja/ja20100727_A.pdf) · [Bing 사이트맵 등록](https://www2.bing.com/webmasters/help/sitemaps-3b5cf6ed)

## 검증과 한계

- `npm.cmd run build`, `node scripts/check-seo.mjs`로 AWS 루트 빌드와 GitHub Pages 경로 빌드에서 공개 페이지 11개를 확인했습니다.
- 교육 예제와 설명을 정적 HTML에서 제공하고, 전체 학습 데이터는 기존 방식대로 필요한 과목만 불러옵니다. 실제 Core Web Vitals는 방문자 데이터가 쌓인 뒤 Search Console에서 확인할 수 있습니다.
- Search Console 인증에는 소유자 계정에서 발급한 값이 필요합니다. 사이트맵 제출만으로 Google이나 Yahoo의 색인 여부, 검색 순위, 노출 시점이 정해지지는 않습니다.
