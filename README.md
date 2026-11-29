# STUDY-LINK

브라우저에서 한국사·TOEIC·JLPT를 공부하고, 모의시험을 풀어 오답을 복습하는 무료 웹사이트입니다.

- 웹사이트 <https://sdylssin.github.io/STUDY-LINK/>
- [Windows 오버레이 앱](https://github.com/SDYLSSIN/LOL_STUDY/releases/latest)
- [자료 출처와 라이선스](public/data/credits.txt)

TRAVEL-LINK의 Next.js App Router와 Feature-Sliced Design 기본 구조를 참고했습니다.

```powershell
npm.cmd ci
npm.cmd run dev
npm.cmd run build
```

개발 주소는 http://localhost:3000 입니다. 프로덕션 정적 파일은 `out/`에 생성합니다.

학습 자료는 `public/data/`에 들어 있습니다. LOL.HISTORY 작업 폴더에서 최신 자료를 가져오려면 웹 프로젝트의 루트에서 `node scripts/import-study-data.mjs <LOL.HISTORY/Data 경로>`를 실행합니다. 모의시험은 기존 학습 카드에서 연습 문제를 구성합니다. 오답과 최근 시험 점수는 브라우저에 저장됩니다.
