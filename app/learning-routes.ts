export const guides = {
  "/korean-history": {
    title: "한국사능력검정시험 무료 학습과 모의고사",
    intro: "한국사 시대별 요약을 읽고, 한능검 기출 단서로 사건과 인물을 떠올려 보세요. 카드에서 정답과 해설을 확인하고 무료 모의고사로 복습할 수 있습니다.",
    subject: "history",
    sections: [
      ["시대별로 읽는 순서", "선사·고조선, 삼국·남북국, 고려·조선, 개항기·일제강점기, 현대 순으로 큰 흐름을 잡으세요."],
      ["기출 단서와 오답 복습", "지문에서 시대를 가늠할 수 있는 제도나 지명을 찾고 답을 먼저 떠올리세요. 선택한 범위의 카드로 모의시험을 풀고 오답 복습에서 다시 확인할 수 있습니다."],
    ],
    related: ["/korean-history/goryeo", "/korean-history/joseon"],
  },
  "/korean-history/goryeo": {
    title: "고려 시대 한국사 요약과 한능검 기출 단서",
    intro: "고려의 건국과 통치 체제부터 무신 정권, 대외 관계, 경제와 문화까지 한능검 대비 순서로 정리합니다.",
    subject: "history", scope: "고려", chapters: [9, 13],
    sections: [["정치·대외 관계 읽는 법", "초기 왕권 강화, 문벌 귀족과 무신 정권, 몽골 침입 이후의 변화를 나누고 등장 인물과 사건을 연결해 보세요."]],
    related: ["/korean-history", "/korean-history/joseon"],
  },
  "/korean-history/joseon": {
    title: "조선 시대 한국사 요약과 한능검 기출 단서",
    intro: "조선의 건국, 전기의 제도와 문화, 임진왜란·호란을 거쳐 후기의 정치와 경제가 어떻게 달라졌는지 살펴봅니다.",
    subject: "history", scope: "조선", chapters: [14, 20],
    sections: [["전기와 후기의 단서 구별하기", "같은 주제가 나와도 추진한 왕과 정책의 배경이 다를 수 있습니다. 건국과 법전 정비, 전란과 복구, 탕평과 세도 정치의 순서로 비교해 보세요."]],
    related: ["/korean-history", "/korean-history/goryeo"],
  },
  "/toeic": {
    title: "토익 단어 암기와 무료 영어 어휘 테스트",
    intro: "회의, 채용, 물류, 고객 서비스, 계약, 마케팅, 시설 관리에 쓰이는 토익 단어와 업무 표현을 공부하세요.",
    subject: "toeic",
    sections: [["토익 단어를 문맥으로 기억하기", "영어 표제어와 한국어 뜻을 짝지어 본 뒤 카드에 나오는 표현을 붙여 읽으세요. 예를 들어 agenda는 회의 안건이며 set the agenda는 회의 안건을 정한다는 뜻입니다."],
      ["한 범위씩 연습하기", "카드 학습에서 범위를 고르고 뜻을 먼저 떠올려 보세요. 업무 문법·연결 표현 범위에서는 접속사와 전치사 표현을 문맥으로 연습하고 같은 범위의 단어 시험으로 확인할 수 있습니다."]],
    related: ["/jlpt", "/custom"],
  },
  "/jlpt": {
    title: "JLPT 일본어 단어·한자·회화 무료 학습",
    intro: "일본어 단어를 N5부터 N1까지 급수별로 공부하고 일본어 표기, 읽기, 한국어 뜻을 함께 확인하세요.",
    subject: "jlpt",
    sections: [["급수와 회화 범위 고르기", "단어를 익힐 때는 급수로, 자주 쓰는 표현을 익힐 때는 일상 회화·여행 회화 등 상황으로 범위를 고르세요."],
      ["단어 시험과 문제 연습", "단어 시험에서 뜻을 확인하고 문제 시험에서 어휘, 문법, 독해를 연습하세요. 제출한 뒤 한국어 해설과 오답을 볼 수 있습니다."]],
    related: ["/jlpt/n2", "/jlpt/n3"],
  },
  "/jlpt/n2": {
    title: "JLPT N2 단어와 한자 읽기 연습",
    intro: "JLPT N2 단어 카드의 일본어 표기, 가나, 한국어 뜻을 비교하고 읽기와 뜻을 함께 복습하세요.",
    subject: "jlpt", scope: "N2",
    sections: [["비슷한 한자어를 구분하는 법", "한자어를 볼 때는 글자 하나의 뜻만으로 단어의 의미를 단정하지 말고, 단어 전체의 읽기와 실제 한국어 뜻을 짝지어 확인하세요. 카드의 연관 한자도 확인할 수 있습니다."]],
    related: ["/jlpt", "/jlpt/n3"],
  },
  "/jlpt/n3": {
    title: "JLPT N3 단어와 일본어 뜻 찾기 연습",
    intro: "JLPT N3 단어를 가나 읽기와 한국어 풀이로 익히고, 카드 검색과 단어 시험으로 기억을 확인하세요.",
    subject: "jlpt", scope: "N3",
    sections: [["N3 단어를 소리부터 복습하기", "표기를 보고 먼저 읽은 뒤 가나와 한글 발음 안내를 확인하세요. 한국어 뜻으로 검색하거나 일본어를 가나로 입력해 같은 단어를 다시 찾아볼 수 있습니다."]],
    related: ["/jlpt", "/jlpt/n2"],
  },
  "/lol-study": {
    title: "롤 학습 오버레이 무료 Windows 앱",
    intro: "LOL.HISTORY는 리그 오브 레전드 경기 화면 위에 짧은 학습 카드와 해설을 띄울 수 있는 무료 Windows 오버레이입니다.",
    sections: [["설치와 화면 배치", "설치 후 Windows 알림 영역에서 설정을 열고 과목이나 커스텀 자료를 선택하세요. 미리 보기로 지문·해설 패널을 확인하고 위치와 갱신 간격을 조정할 수 있습니다."],
      ["게임 중 표시 방식", "학습 지문과 해설을 별도 패널로 보여 줍니다. 창 모드나 테두리 없는 창 모드에서 사용하세요. Riot Games 공식 앱이 아니며 Vanguard 호환성은 확인되지 않았습니다."]],
    related: ["/custom", "/korean-history"],
  },
  "/custom": {
    title: "커스텀 학습 자료 만들기와 TXT 불러오기",
    intro: "Windows 학습 오버레이에 직접 만든 질문·답변, 수업 노트 또는 단어장을 넣어 공부할 수 있습니다.",
    sections: [["학습 폴더와 직접 입력", "앱 설정에서 학습 자료 → 커스텀 자료를 선택하세요. +로 학습 폴더를 만든 뒤 제목은 선택 사항으로 두고 질문은 50자, 답변은 100자까지 입력해 내용 저장을 누릅니다."],
      ["TXT 파일로 노트 공부하기", "TXT 불러오기에서 파일을 선택하면 본문을 100자 단위로 나눕니다. 이전·다음 페이지로 확인하고 내용 저장을 누르면 오버레이에 두 페이지씩 표시됩니다."],
      ["저장한 내용을 이어서 쓰기", "자료는 Windows 사용자 데이터에 저장됩니다. 앱에서 같은 커스텀 폴더를 선택해 편집하거나 다시 표시할 수 있습니다."]],
    related: ["/lol-study", "/toeic"],
  },
} as const;

export type GuidePath = keyof typeof guides;
export type Guide = typeof guides[GuidePath];

export const guidePaths = Object.keys(guides) as GuidePath[];
export const publicBase = process.env.STUDY_LINK_BASE_PATH ?? "";
export const guideHref = (path: GuidePath) => publicBase + path + "/";
export const overlayDownload = "https://github.com/SDYLSSIN/LOL_STUDY/releases/latest";
