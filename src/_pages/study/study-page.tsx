"use client";

import { useEffect, useId, useState } from "react";

const subjects = {
  history: { name: "한국사", caption: "시대별 이론과 문제", symbol: "史" },
  toeic: { name: "영어 TOEIC", caption: "업무 상황별 핵심 어휘", symbol: "Aa" },
  jlpt: { name: "일본어 JLPT", caption: "N5부터 N1까지 어휘", symbol: "あ" },
};
type Subject = keyof typeof subjects;
type Card = { id: string; group: string; prompt: string; answer: string; hint?: string; detail?: string };
type Chapter = { Number: number; Title: string; Overview: string; Sections: { Title: string; Text: string }[] };
type Deck = { cards: Card[]; chapters?: Chapter[] };
type Mode = "study" | "exam" | "review" | "theory";
type Question = { card: Card; choices: string[] };
type Attempt = { subject: Subject; correct: number; total: number; date: string };
const download = "https://github.com/SDYLSSIN/LOL_STUDY/releases/latest";
const modes: { id: Mode; label: string }[] = [
  { id: "study", label: "카드 학습" }, { id: "theory", label: "이론집" },
  { id: "exam", label: "모의시험" }, { id: "review", label: "오답 복습" },
];

function shuffle<T>(items: T[]) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy;
}

function createExam(cards: Card[], length: number): Question[] {
  const answers = Array.from(new Set(cards.map(card => card.answer)));
  if (answers.length < 4) return [];
  return shuffle(cards).slice(0, length).map(card => {
    const sameGroup = Array.from(new Set(cards.filter(item => item.group === card.group && item.answer !== card.answer)
      .map(item => item.answer)));
    const options = sameGroup.length >= 3 ? sameGroup : answers.filter(answer => answer !== card.answer);
    return { card, choices: shuffle([card.answer, ...shuffle(options).slice(0, 3)]) };
  });
}

function readSaved<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback; }
  catch { return fallback; }
}

function writeSaved(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch { /* 브라우저에서 저장을 차단해도 현재 학습은 계속됩니다. */ }
}

export function StudyPage() {
  const groupId = useId();
  const [subject, setSubject] = useState<Subject>("history");
  const [mode, setMode] = useState<Mode>("study");
  const [deck, setDeck] = useState<Deck>();
  const [failed, setFailed] = useState(false);
  const [scope, setScope] = useState("");
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [showAnswers, setShowAnswers] = useState(true);
  const [length, setLength] = useState(5);
  const [exam, setExam] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [wrong, setWrong] = useState<Record<string, string[]>>({});
  const [latest, setLatest] = useState<Attempt>();

  useEffect(() => {
    setWrong(readSaved("study-link:wrong", {}));
    setLatest(readSaved<Attempt | undefined>("study-link:latest", undefined));
    setShowAnswers(readSaved<boolean>("study-link:show-answers", true) !== false);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch(new URL(`data/${subject}.json`, document.baseURI), { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error("학습 자료를 불러오지 못했습니다.");
        return response.json() as Promise<Deck>;
      })
      .then(setDeck)
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [subject]);

  const allCards = deck?.cards ?? [];
  const groups = Array.from(new Set(allCards.map(card => card.group)));
  const cards = scope ? allCards.filter(card => card.group === scope) : allCards;
  const shownCards = mode === "review" ? cards.filter(card => (wrong[subject] ?? []).includes(card.id)) : cards;
  const card = shownCards[index];
  const chapter = deck?.chapters?.[index];
  const correct = exam.filter((question, item) => answers[item] === question.card.answer).length;

  function reset() {
    setIndex(0); setRevealed(false); setExam([]); setAnswers({}); setSubmitted(false);
  }

  function chooseSubject(value: Subject) {
    if (subject === value) return;
    reset(); setScope(""); setDeck(undefined); setFailed(false); setMode("study"); setSubject(value);
  }

  function chooseMode(value: Mode) {
    if (value === mode) return;
    reset(); setMode(value);
  }

  function submit() {
    const ids = new Set(wrong[subject] ?? []);
    exam.forEach(({ card }, item) => {
      if (answers[item] === card.answer) ids.delete(card.id);
      else ids.add(card.id);
    });
    const nextWrong = { ...wrong, [subject]: [...ids] };
    const result = { subject, correct, total: exam.length, date: new Date().toISOString() };
    setWrong(nextWrong); setLatest(result); setSubmitted(true);
    writeSaved("study-link:wrong", nextWrong);
    writeSaved("study-link:latest", result);
    window.scrollTo({ top: 0 });
  }

  function navigation(total: number) {
    return <div className="controls">
      <button className="secondary" disabled={index === 0} onClick={() => { setIndex(index - 1); setRevealed(false); }}>이전</button>
      <span>{index + 1} / {total.toLocaleString()}</span>
      <button className="secondary" disabled={index + 1 >= total} onClick={() => { setIndex(index + 1); setRevealed(false); }}>다음</button>
    </div>;
  }

  return <>
    <header className="site-header"><div className="shell header-row">
      <a className="brand" href="./"><span>SL</span> STUDY-LINK</a>
      <a className="download" href={download}>Windows 앱 다운로드 ↗</a>
    </div></header>
    <main className="shell">
      <div className="intro"><h1>학습과 모의시험</h1><p>과목을 골라 공부하고, 시험에서 틀린 문제를 다시 풀어 보세요.</p></div>
      <div className="subjects" aria-label="학습 과목">{(Object.keys(subjects) as Subject[]).map(key =>
        <button key={key} className="subject" aria-pressed={subject === key} onClick={() => chooseSubject(key)}>
          <span className="symbol" aria-hidden="true">{subjects[key].symbol}</span><span><strong>{subjects[key].name}</strong><small>{subjects[key].caption}</small></span>
        </button>)}</div>
      <section className="workspace" aria-label={subjects[subject].name}>
        <nav className="tabs" aria-label="학습 방식">{modes.filter(item => item.id !== "theory" || subject === "history").map(item =>
          <button key={item.id} aria-pressed={mode === item.id} onClick={() => chooseMode(item.id)}>{item.label}</button>)}</nav>
        <div className="answer-settings">
          <button type="button" className="answer-toggle" role="switch" aria-checked={showAnswers} onClick={() => {
            const next = !showAnswers;
            setShowAnswers(next);
            setRevealed(false);
            writeSaved("study-link:show-answers", next);
          }}>
            <span className="switch-track" aria-hidden="true" />
            <span>정답 자동 표시</span>
          </button>
          <small>모든 과목의 카드 학습과 오답 복습에 적용됩니다.</small>
        </div>
        {mode !== "theory" && !exam.length && <div className="filter">
          <label htmlFor={groupId}>학습 범위</label>
          <select id={groupId} value={scope} onChange={event => { setScope(event.target.value); reset(); }}>
            <option value="">전체</option>{groups.map(group => <option key={group}>{group}</option>)}
          </select>
        </div>}
        {failed ? <p role="alert">자료를 불러오지 못했습니다. 페이지를 새로고침해 주세요.</p> : !deck ? <p role="status">자료를 불러오는 중입니다.</p> : <>
          {(mode === "study" || mode === "review") && (card ? <>
            <article className="card"><small>{card.group}</small><h2>{card.prompt}</h2>{card.hint && <p>{card.hint}</p>}
              {showAnswers || revealed ? <div className="answer" aria-live="polite"><strong>{card.answer}</strong>{card.detail && <p>{card.detail}</p>}</div>
                : <button className="primary" onClick={() => setRevealed(true)}>정답 보기</button>}
            </article>{navigation(shownCards.length)}
          </> : <p>이 범위에 저장된 오답이 없습니다. 모의시험을 먼저 풀어 보세요.</p>)}
          {mode === "theory" && chapter && <>
            <div className="filter"><label htmlFor={`${groupId}-chapter`}>찾아보기</label><select id={`${groupId}-chapter`} value={index}
              onChange={event => setIndex(Number(event.target.value))}>{deck.chapters?.map((item, position) =>
                <option key={item.Number} value={position}>{item.Number}장 {item.Title}</option>)}</select></div>
            <article className="card"><h2>{chapter.Number}장 {chapter.Title}</h2><p>{chapter.Overview}</p>
              {chapter.Sections.map(section => <section key={section.Title}><h3>{section.Title}</h3><p>{section.Text}</p></section>)}
            </article>{navigation(deck.chapters?.length ?? 0)}
          </>}
          {mode === "exam" && (!exam.length ? <>
            <h2>모의시험 시작</h2>
            <p>선택 범위에서 연습 문제를 뽑습니다. 제출하면 점수와 해설이 나옵니다.</p>
            <div className="filter"><label htmlFor={`${groupId}-length`}>문제 수</label>
              <select id={`${groupId}-length`} value={length} onChange={event => setLength(Number(event.target.value))}>
                {[5, 10, 20].map(count => <option key={count} value={count}>{count}문제</option>)}
              </select></div>
            <button className="primary" disabled={new Set(cards.map(item => item.answer)).size < 4}
              onClick={() => setExam(createExam(cards, length))}>시험 시작</button>
            {latest?.subject === subject && <p className="muted">최근 점수 {latest.correct} / {latest.total}</p>}
          </> : <>
            {submitted && <div className="answer"><h2>시험 결과 {correct} / {exam.length}</h2>
              <button className="secondary" onClick={() => chooseMode("review")}>오답 복습</button>{" "}
              <button className="secondary" onClick={reset}>새 시험</button></div>}
            {exam.map(({ card: question, choices }, item) => <fieldset key={question.id}>
              <legend>{item + 1}. {question.prompt}</legend>{question.hint && <p>{question.hint}</p>}
              {choices.map(choice => <label className="choice" key={choice}>
                <input type="radio" name={`question-${item}`} checked={answers[item] === choice} disabled={submitted}
                  onChange={() => setAnswers({ ...answers, [item]: choice })} />{choice}
              </label>)}
              {submitted && <div className="answer"><strong>{answers[item] === question.answer ? "정답" : "오답"} · {question.answer}</strong>
                {question.detail && <p>{question.detail}</p>}</div>}
            </fieldset>)}
            {!submitted && <button className="primary" disabled={Object.keys(answers).length !== exam.length}
              onClick={submit}>제출하기 ({Object.keys(answers).length}/{exam.length})</button>}
          </>)}
        </>}
      </section>
      <footer className="footer"><div><strong>STUDY-LINK</strong><p>학습 자료와 모의시험은 무료입니다. 시험 기록은 이 브라우저에 저장됩니다.</p>
        <a href="data/credits.txt">자료 출처</a></div><div><a href="mailto:eodbs0324@gmail.com">광고·제휴 문의</a>
        <p>자율 후원 · 토스뱅크 1000-2952-7781 김대윤</p></div></footer>
    </main>
  </>;
}
