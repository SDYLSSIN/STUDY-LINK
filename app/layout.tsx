import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./study.css";

export const metadata: Metadata = {
  title: "STUDY-LINK | 한국사 · TOEIC · JLPT",
  description: "한국사 이론과 어휘 카드를 공부하고 모의시험으로 복습하세요.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="ko"><body>{children}</body></html>;
}
