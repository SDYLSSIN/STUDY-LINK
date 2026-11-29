import type { Metadata } from "next";
import { guides, type GuidePath } from "./learning-routes";

export const site = new URL(process.env.STUDY_LINK_SITE_URL || "https://d3ohnwj8w5a11y.cloudfront.net").origin;
export const guideUrl = (path: GuidePath) => site + path + "/";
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

function metadata(title: string, description: string, url: string, language: keyof typeof urls): Metadata {
  const google = process.env.GOOGLE_SITE_VERIFICATION?.trim();
  return {
    title, description,
    alternates: { canonical: url },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-snippet": -1 } },
    ...(url === urls.ko && google ? { verification: { google } } : {}),
    openGraph: { title, description, url, siteName: "STUDY-LINK",
      type: "website", locale: language === "ko" ? "ko_KR" : "ja_JP" },
    twitter: { card: "summary", title, description },
  };
}

export function editionMetadata(language: keyof typeof urls): Metadata {
  const { title, description } = editions[language];
  return metadata(title, description, urls[language], language);
}

export function guideMetadata(path: GuidePath): Metadata {
  const { title, intro } = guides[path];
  return metadata(`${title} | STUDY-LINK`, intro, guideUrl(path), "ko");
}
