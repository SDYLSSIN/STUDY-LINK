# STUDY-LINK

브라우저에서 한국사·TOEIC·JLPT를 공부하고, 모의시험을 풀어 오답을 복습하는 무료 웹사이트입니다.

- 웹사이트 <https://studywithlink.com/>
- [Windows 오버레이 앱](https://github.com/SDYLSSIN/LOL_STUDY/releases/latest)
- [자료 출처와 라이선스](public/data/credits.txt)

TRAVEL-LINK의 Next.js App Router와 Feature-Sliced Design 기본 구조를 참고했습니다.

```powershell
npm.cmd ci
npm.cmd run dev
npm.cmd run build
```

개발 주소는 http://localhost:3000 입니다. 프로덕션 정적 파일은 `out/`에 생성합니다.

AWS 배포와 Google·Bing 사이트맵 등록 절차는 [검색 최적화 및 배포 문서](SEO.md)에 정리했습니다.

상단의 언어 선택에서 **日本語**를 고르면 일본어로 한국어를 학습할 수 있습니다. 마지막으로 본 카드는 과목과 범위별로 브라우저 쿠키에 저장됩니다. 일본어판 자료는 `public/data/korean.json`과 `public/data/korean-questions.json`에 있습니다.

학습 자료는 `public/data/`에 들어 있습니다. LOL.HISTORY 작업 폴더에서 최신 자료를 가져오려면 웹 프로젝트의 루트에서 `node scripts/import-study-data.mjs <LOL.HISTORY/Data 경로>`를 실행합니다. 모의시험은 기존 학습 카드에서 연습 문제를 구성합니다. 오답과 최근 시험 점수는 브라우저에 저장됩니다.

JLPT 카드에 포함된 한자의 훈음과 글자 구성을 갱신하려면 자료를 가져온 뒤 `node scripts/build-kanji-reference.mjs <LibHangul hanja.txt> <KanjiVG XML.gz>`를 실행합니다. [한자 참고 자료 및 라이선스](public/data/kanji-reference-license.txt)
JLPT 모의문제 제출 후 **문제 개선에 참여하기**에서 응답 파일을 선택적으로 저장할 수 있습니다. 운영자는 학생이 공유에 동의한 파일을 한 폴더에 모아 `node scripts/report-jlpt-practice.mjs <응답 폴더>`로 집계합니다. 결과는 문항별 정답률, 선택지별 응답 수, 급수·문제 수별 시험 전체 시간 중앙값을 보여 줍니다. 문항당 20개 응답부터 검토 후보를 표시하며, 표본 정답률은 공식 JLPT 점수로 환산하지 않습니다.
