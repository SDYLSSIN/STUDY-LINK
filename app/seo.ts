import type { Metadata } from "next";

export const site = "https://d3ohnwj8w5a11y.cloudfront.net";
export const urls = { ko: `${site}/`, ja: `${site}/ja/index.html` };
export const editions = {
  ko: {
    title: "STUDY-LINK | 무료 한국사·TOEIC·JLPT 학습과 모의시험",
    description: "한국사능력검정시험 이론과 기출 학습 카드, TOEIC 영어 단어, JLPT 일본어 단어와 상황별 회화를 무료로 공부하고 모의시험과 오답 복습을 이용하세요.",
  },
  ja: {
    title: "STUDY-LINK | 日本語で学ぶ韓国語・単語・会話・無料テスト",
    description: "ハングルの基礎単語、日常・旅行の韓国語会話を日本語訳とカタカナの発音ガイドで学べます。無料の単語テストと文法・読解問題も利用できます。",
  },
};

export function editionMetadata(language: keyof typeof urls): Metadata {
  const { title, description } = editions[language];
  return {
    title, description,
    alternates: { canonical: urls[language] },
    openGraph: { title, description, url: urls[language], siteName: "STUDY-LINK",
      type: "website", locale: language === "ko" ? "ko_KR" : "ja_JP" },
  };
}
