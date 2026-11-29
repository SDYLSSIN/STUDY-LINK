"use client";

import { useEffect, useId, useState } from "react";
import { KanjiExplanation, type Kanji } from "./kanji";

const subjects = {
  history: { name: "한국사", mobileName: "한국사", caption: "시대별 이론과 문제", symbol: "史" },
  toeic: { name: "영어 TOEIC", mobileName: "영어", caption: "업무 상황별 핵심 어휘", symbol: "Aa" },
  jlpt: { name: "일본어 JLPT", mobileName: "일본어", caption: "급수별 어휘와 상황별 회화", symbol: "あ" },
};
type Subject = keyof typeof subjects;
type Card = { id: string; group: string; prompt: string; answer: string; hint?: string; detail?: string;
  pronunciation?: string; aliases?: string[]; kind?: string; passage?: string };
type Practice = Card & { choices: string[] };
type Chapter = { Number: number; Title: string; Overview: string; Sections: { Title: string; Text: string }[] };
type Deck = { cards: Card[]; chapters?: Chapter[]; kanji?: Record<string, Kanji> };
type Mode = "study" | "exam" | "questions" | "review" | "theory";
type Question = { card: Card; choices: string[] };
type Attempt = { subject: Subject; correct: number; total: number; date: string; mode?: Mode };
type Bookmark = { subject: Subject; mode: Mode; scope: string; cardId: string; chapterIndex: number; letter: string };
type ReturnCard = Pick<Bookmark, "mode" | "scope" | "cardId" | "letter"> & {
  search: string; exam: Question[]; answers: Record<number, string>; submitted: boolean; revealed: boolean;
};
const bookmarkCookie = "study_link_bookmark";
const allowedModes: Mode[] = ["study", "theory", "exam", "questions", "review"];
const isJlptLevel = (group: string) => /^N[1-5]$/.test(group);
const normalized = (text: string) => text.normalize("NFKC").toLowerCase().trim();
const compact = (text: string) => normalized(text).replace(/[\s\p{P}]/gu, "");
const download = "https://github.com/SDYLSSIN/LOL_STUDY/releases/latest";
const jlptSamples = "https://www.jlpt.jp/e/samples/forlearners.html";
const jlptWorkbook = "https://www.jlpt.jp/e/samples/sampleindex.html";
const modes: { id: Mode; label: string }[] = [
  { id: "study", label: "카드 학습" }, { id: "theory", label: "이론집" },
  { id: "exam", label: "모의시험" },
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

function readBookmark(): Bookmark | undefined {
  try {
    const saved = document.cookie.split("; ").find(cookie => cookie.startsWith(bookmarkCookie + "="));
    if (!saved) return;
    const value: Bookmark = JSON.parse(decodeURIComponent(saved.slice(bookmarkCookie.length + 1)));
    if (!Object.hasOwn(subjects, value.subject) || !allowedModes.includes(value.mode)) return;
    return {
      ...value,
      mode: (value.mode === "theory" && value.subject !== "history") ||
        (value.mode === "questions" && value.subject !== "jlpt") ? "study" : value.mode,
      scope: typeof value.scope === "string" ? value.scope.slice(0, 80) : "",
      cardId: typeof value.cardId === "string" ? value.cardId.slice(0, 80) : "",
      chapterIndex: Number.isInteger(value.chapterIndex) ? Math.max(0, value.chapterIndex) : 0,
      letter: value.subject === "jlpt" && value.mode === "study" && /^\p{Script=Han}$/u.test(value.letter) ? value.letter : "",
    };
  } catch { return; }
}

export function StudyPage() {
  const groupId = useId();
  const [subject, setSubject] = useState<Subject>("history");
  const [mode, setMode] = useState<Mode>("study");
  const [deck, setDeck] = useState<Deck>();
  const [practice, setPractice] = useState<Practice[]>([]);
  const [practiceFailed, setPracticeFailed] = useState(false);
  const [failed, setFailed] = useState(false);
  const [scope, setScope] = useState("");
  const [search, setSearch] = useState("");
  const [index, setIndex] = useState(0);
  const [cardId, setCardId] = useState("");
  const [letter, setLetter] = useState("");
  const [returnCards, setReturnCards] = useState<ReturnCard[]>([]);
  const [bookmarkReady, setBookmarkReady] = useState(false);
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
    const saved = readBookmark();
    if (saved) {
      setSubject(saved.subject); setMode(saved.mode); setScope(saved.scope);
      setCardId(saved.cardId); setIndex(saved.chapterIndex); setLetter(saved.letter);
    }
    setBookmarkReady(true);
  }, []);

  useEffect(() => {
    if (!bookmarkReady) return;
    const controller = new AbortController();
    async function load<T>(file: string): Promise<T> {
      const response = await fetch(new URL(`data/${file}.json`, document.baseURI), { signal: controller.signal });
      if (!response.ok) throw new Error("학습 자료를 불러오지 못했습니다.");
      return response.json();
    }
    const cards = load<Deck>(subject);
    const completeDeck = subject === "jlpt"
      ? Promise.all([cards, load<Record<string, Kanji>>("kanji-reference").catch(() => ({}))])
        .then(([data, kanji]) => ({ ...data, kanji }))
      : cards;
    completeDeck.then(data => { if (!controller.signal.aborted) setDeck(data); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    if (subject === "jlpt") {
      load<Practice[]>("jlpt-questions").then(data => { if (!controller.signal.aborted) setPractice(data); })
        .catch(() => { if (!controller.signal.aborted) setPracticeFailed(true); });
    }
    return () => controller.abort();
  }, [subject, bookmarkReady]);

  const allCards = deck?.cards ?? [];
  const groups = Array.from(new Set(allCards.map(card => card.group))).filter(group => mode !== "questions" || isJlptLevel(group));
  const cards = scope ? allCards.filter(card => card.group === scope) : allCards;
  const searchTerms = normalized(search).split(/\s+/u).filter(Boolean);
  const compactQuery = compact(search);
  const matchingCards = mode === "study" && searchTerms.length > 0 ? cards.map(card => {
    const huneum = deck?.kanji ? Array.from(card.prompt, letter => deck.kanji?.[letter]?.huneum).join(" ") : "";
    const pronunciation = [card.pronunciation, ...(card.aliases ?? [])].filter((value): value is string => Boolean(value)).map(compact);
    const text = normalized([card.prompt, card.answer, card.pronunciation, card.hint, card.detail, huneum, ...(card.aliases ?? [])]
      .filter(Boolean).join(" "));
    let score = searchTerms.every(term => text.includes(term)) ? 1 : 0;
    if (compactQuery) {
      if (pronunciation.some(value => value.includes(compactQuery))) score = 2;
      if (pronunciation.includes(compactQuery) || compact(card.prompt) === compactQuery || compact(card.answer) === compactQuery) score = 3;
    }
    return { card, score };
  }).filter(result => result.score > 0).sort((left, right) => right.score - left.score).map(result => result.card) : cards;
  const practiceCards = subject === "jlpt" ? practice.filter(card => !scope || card.group === scope) : [];
  const shownCards = mode === "review" ? [...cards, ...practiceCards].filter(card => (wrong[subject] ?? []).includes(card.id)) : matchingCards;
  const cardIndex = Math.max(0, shownCards.findIndex(item => item.id === cardId));
  const card = shownCards[cardIndex];
  const chapterIndex = index < (deck?.chapters?.length ?? 0) ? index : 0;
  const chapter = deck?.chapters?.[chapterIndex];
  const letterNote = mode === "study" && letter ? deck?.kanji?.[letter] : undefined;
  const correct = exam.filter((question, item) => answers[item] === question.card.answer).length;
  const isExam = mode === "exam" || mode === "questions";
  const inExamMenu = isExam || mode === "review";
  const questionCounts = mode === "questions" ? [5, 10, 20].filter(count => count <= practiceCards.length) : [5, 10, 20];
  const examLength = questionCounts.includes(length) ? length : (questionCounts[0] ?? 0);
  const savedCardId = cardId || ((mode === "study" || mode === "review") && !letter ? card?.id ?? "" : "");

  useEffect(() => {
    if (!bookmarkReady) return;
    const bookmark: Bookmark = { subject, mode, scope, cardId: savedCardId, chapterIndex: index, letter };
    try {
      document.cookie = `${bookmarkCookie}=${encodeURIComponent(JSON.stringify(bookmark))}; Max-Age=31536000; Path=${location.pathname}; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    } catch { /* 쿠키가 차단되어도 현재 화면은 계속 사용할 수 있습니다. */ }
  }, [bookmarkReady, subject, mode, scope, savedCardId, index, letter]);

  function reset() {
    setIndex(0); setCardId(""); setLetter(""); setRevealed(false); setExam([]); setAnswers({}); setSubmitted(false);
  }

  function chooseSubject(value: Subject) {
    if (subject === value) return;
    reset(); setScope(""); setSearch(""); setReturnCards([]); setDeck(undefined); setFailed(false); setPractice([]); setPracticeFailed(false);
    setMode("study"); setSubject(value);
  }

  function chooseMode(value: Mode) {
    if (value === mode) return;
    if (value === "questions" && scope && !isJlptLevel(scope)) setScope("");
    reset(); setReturnCards([]); setMode(value);
  }

  function submit() {
    const ids = new Set(wrong[subject] ?? []);
    exam.forEach(({ card }, item) => {
      if (answers[item] === card.answer) ids.delete(card.id);
      else ids.add(card.id);
    });
    const nextWrong = { ...wrong, [subject]: [...ids] };
    const result = { subject, correct, total: exam.length, date: new Date().toISOString(), mode };
    setWrong(nextWrong); setLatest(result); setSubmitted(true);
    writeSaved("study-link:wrong", nextWrong);
    writeSaved("study-link:latest", result);
    window.scrollTo({ top: 0 });
  }

  function kanjiNotes(card: Card) {
    return subject === "jlpt" && !card.kind && deck?.kanji && <KanjiExplanation key={card.id}
      word={card.prompt} notes={deck.kanji} openCard={openRelatedCard} />;
  }

  function openRelatedCard(next: string) {
    setReturnCards(previous => [...previous, { mode, scope, search, cardId: card?.id ?? cardId, letter,
      exam, answers, submitted, revealed }]);
    reset(); setMode("study"); setScope(""); setSearch(""); setRevealed(true);
    setLetter(next);
  }

  function backToCard(original = false) {
    const previous = returnCards[original ? 0 : returnCards.length - 1];
    reset();
    if (!previous) return;
    setMode(previous.mode); setScope(previous.scope); setSearch(previous.search);
    setCardId(previous.cardId); setLetter(previous.letter);
    setExam(previous.exam); setAnswers(previous.answers); setSubmitted(previous.submitted); setRevealed(previous.revealed);
    setReturnCards(original ? [] : returnCards.slice(0, -1));
  }

  function navigation(total: number) {
    const isTheory = mode === "theory";
    const current = isTheory ? chapterIndex : cardIndex;
    function move(position: number) {
      if (isTheory) setIndex(position);
      else { setCardId(shownCards[position].id); setReturnCards([]); }
      setRevealed(false);
    }
    return <div className="controls">
      <button className="secondary" disabled={current === 0} onClick={() => move(current - 1)}>이전</button>
      <div className="page-number">
        <input key={`${current}-${total}`} type="text" inputMode="numeric" enterKeyHint="go" aria-label="현재 페이지"
          defaultValue={current + 1}
          onKeyDown={event => { if (event.key === "Enter" && !event.nativeEvent.isComposing) event.currentTarget.blur(); }}
          onBlur={event => {
            const entered = event.currentTarget.value.normalize("NFKC").trim();
            const page = /^\d+$/u.test(entered) ? Math.max(1, Math.min(total, Number(entered))) : current + 1;
            event.currentTarget.value = String(page);
            if (page !== current + 1) move(page - 1);
          }} />
        <span>/ {total.toLocaleString()}</span>
      </div>
      <button className="secondary" disabled={current + 1 >= total} onClick={() => move(current + 1)}>다음</button>
    </div>;
  }

  return <>
    <header className="site-header"><div className="shell header-row">
      <a className="brand" href="./"><span>SL</span> STUDY-LINK</a>
      <a className="download" href={download}>Windows 앱 다운로드 ↗</a>
    </div></header>
    <main className="shell">
      <div className="subjects" aria-label="학습 과목">{(Object.keys(subjects) as Subject[]).map(key =>
        <button key={key} className="subject" aria-label={subjects[key].name} aria-pressed={subject === key} onClick={() => chooseSubject(key)}>
          <span className="symbol" aria-hidden="true">{subjects[key].symbol}</span>
          <span className="subject-detail"><strong>{subjects[key].name}</strong><small>{subjects[key].caption}</small></span>
          <strong className="subject-compact">{subjects[key].mobileName}</strong>
        </button>)}</div>
      <section className="workspace" aria-label={subjects[subject].name}>
        <nav className="tabs" aria-label="학습 방식">{modes
          .filter(item => item.id !== "theory" || subject === "history")
          .map(item => <button key={item.id} aria-pressed={item.id === "exam" ? inExamMenu : mode === item.id}
            onClick={() => { if (item.id !== "exam" || !inExamMenu) chooseMode(item.id); }}>{item.label}</button>)}</nav>
        {inExamMenu && !exam.length && <nav className="exam-types" aria-label="모의시험 메뉴">
          <button type="button" className="secondary" aria-pressed={mode === "exam"} onClick={() => chooseMode("exam")}>
            {subject === "jlpt" ? "단어 시험" : "시험 응시"}
          </button>
          {subject === "jlpt" && <button type="button" className="secondary" aria-pressed={mode === "questions"}
            onClick={() => chooseMode("questions")}>문제 시험</button>}
          <button type="button" className="secondary" aria-pressed={mode === "review"} onClick={() => chooseMode("review")}>오답 복습</button>
        </nav>}
        {(mode === "study" || mode === "review") &&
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
        </div>}
        {mode !== "theory" && !exam.length && <div className={mode === "study" ? "study-filters" : "filter"}>
          <div className="scope-field">
          <label htmlFor={groupId}>{mode === "study" ? "범위" : "학습 범위"}</label>
          <select id={groupId} value={scope} onChange={event => { setScope(event.target.value); reset(); setReturnCards([]); }}>
            <option value="">전체</option>
            {subject === "jlpt" ? <>
              {groups.some(group => !isJlptLevel(group)) && <optgroup label="상황별 회화">
                {groups.filter(group => !isJlptLevel(group)).map(group => <option key={group}>{group}</option>)}
              </optgroup>}
              <optgroup label="JLPT 급수">{groups.filter(isJlptLevel).map(group => <option key={group}>{group}</option>)}</optgroup>
            </> : groups.map(group => <option key={group}>{group}</option>)}
          </select>
          </div>
        {mode === "study" && <div className="card-search" role="search">
          <label htmlFor={`${groupId}-search`}>검색</label>
          <input type="search" id={`${groupId}-search`} value={search} placeholder="단어, 한국어 뜻, 한글 발음"
            onChange={event => { setSearch(event.target.value); setCardId(""); setLetter(""); setReturnCards([]); setRevealed(false); }} />
        </div>}
        </div>}
        {failed ? <p role="alert">자료를 불러오지 못했습니다. 페이지를 새로고침해 주세요.</p> : !deck ? <p role="status">자료를 불러오는 중입니다.</p> : <>
          {!letterNote && (mode === "study" || mode === "review") && card && navigation(shownCards.length)}
          {mode === "study" && searchTerms.length > 0 && <p className="search-count" role="status">검색 결과 {matchingCards.length.toLocaleString()}개</p>}
          {mode === "study" && (returnCards.length > 0 || letterNote) && <div className="related-navigation">
            <button type="button" className="secondary" onClick={() => backToCard()}>
              {returnCards.length > 0 ? "이전 카드로" : "단어장으로"}</button>
            {returnCards.length > 0 && <button type="button" className="secondary" onClick={() => backToCard(true)}>원래 카드로</button>}
          </div>}
          {letterNote && deck.kanji && <article className="card"><small>연관 한자 카드</small><h2 lang="ja">{letter}</h2>
            <div className="answer">
              <strong>일본어 뜻</strong>
              <p>{letterNote.japaneseMeaning ?? "한국어 뜻 자료 없음"}
                {letterNote.translatedMeaning && <small className="reading-note">사전 뜻 번역</small>}
              </p>
              {letterNote.representative && <p><b>대표 읽기</b>
                <span className="reading-note" lang="ja">{letterNote.representative}</span>
                {letterNote.koreanPronunciation && <span className="reading-note">{letterNote.koreanPronunciation}</span>}
              </p>}
              <KanjiExplanation key={letter} word={letter} notes={deck.kanji} openCard={openRelatedCard} />
            </div>
          </article>}
          {!letterNote && (mode === "study" || mode === "review") && (card ? <>
            <article className="card"><small>{card.group}</small><h2>{card.prompt}</h2>{card.hint && <p>
              <span lang={subject === "jlpt" ? "ja" : undefined}>{card.hint}</span>
              {card.pronunciation && <span className="reading-note">{card.pronunciation}</span>}</p>}
              {card.passage && <p lang="ja" className="passage">{card.passage}</p>}
              {showAnswers || revealed ? <div className="answer" aria-live="polite"><strong>{card.answer}</strong>{card.detail && <p>{card.detail}</p>}{kanjiNotes(card)}</div>
                : <button className="primary" onClick={() => setRevealed(true)}>정답 보기</button>}
            </article>
          </> : <p>{mode === "review" ? "이 범위에 저장된 오답이 없습니다. 모의시험을 먼저 풀어 보세요."
            : "선택한 범위에 검색 결과가 없습니다. 검색어나 학습 범위를 바꿔 보세요."}</p>)}
          {mode === "theory" && chapter && <>
            <div className="filter"><label htmlFor={`${groupId}-chapter`}>찾아보기</label><select id={`${groupId}-chapter`} value={chapterIndex}
              onChange={event => setIndex(Number(event.target.value))}>{deck.chapters?.map((item, position) =>
                <option key={item.Number} value={position}>{item.Number}장 {item.Title}</option>)}</select></div>
            <article className="card"><h2>{chapter.Number}장 {chapter.Title}</h2><p>{chapter.Overview}</p>
              {chapter.Sections.map(section => <section key={section.Title}><h3>{section.Title}</h3><p>{section.Text}</p></section>)}
            </article>{navigation(deck.chapters?.length ?? 0)}
          </>}
          {isExam && (!exam.length ? <>
            <h2>{mode === "questions" ? "JLPT 문제 시험" : subject === "jlpt" ? "JLPT 단어 시험" : "모의시험 시작"}</h2>
            {mode === "questions" ? <>
              <p>공식 출제 유형을 참고해 만든 한자 읽기·어휘 문맥·문법·독해 연습 문제입니다. 제출하면 한국어 해설을 볼 수 있습니다.</p>
              <p><a href={jlptSamples} target="_blank" rel="noreferrer">JLPT 공식 예제 ↗</a>{" · "}
                <a href={jlptWorkbook} target="_blank" rel="noreferrer">공식 연습문제집·청해 ↗</a></p>
              {practiceFailed ? <p role="alert">문제를 불러오지 못했습니다.</p> :
                <p>{practice.length ? `선택 범위 ${practiceCards.length}문제` : "문제를 불러오는 중입니다."}</p>}
            </> : <p>선택 범위에서 연습 문제를 뽑습니다. 제출하면 점수와 해설이 나옵니다.</p>}
            <div className="filter"><label htmlFor={`${groupId}-length`}>문제 수</label>
              <select id={`${groupId}-length`} value={examLength} disabled={!examLength} onChange={event => setLength(Number(event.target.value))}>
                {questionCounts.map(count => <option key={count} value={count}>{count}문제</option>)}
              </select></div>
            <button className="primary" disabled={mode === "questions" ? !examLength : new Set(cards.map(item => item.answer)).size < 4}
              onClick={() => setExam(mode === "questions" ? shuffle(practiceCards).slice(0, examLength)
                .map(card => ({ card, choices: shuffle(card.choices) })) : createExam(cards, examLength))}>시험 시작</button>
            {latest?.subject === subject && (latest.mode ?? "exam") === mode && <p className="muted">최근 점수 {latest.correct} / {latest.total}</p>}
          </> : <>
            {submitted && <div className="answer"><h2>시험 결과 {correct} / {exam.length}</h2>
              <button className="secondary" onClick={() => chooseMode("review")}>오답 복습</button>{" "}
              <button className="secondary" onClick={reset}>새 시험</button></div>}
            {exam.map(({ card: question, choices }, item) => <fieldset key={question.id}>
              <legend>{item + 1}. {question.prompt}</legend>{question.hint && <p>{question.hint}</p>}
              {question.kind && <small>{question.group} · {question.kind}</small>}
              {question.passage && <p lang="ja" className="passage">{question.passage}</p>}
              {choices.map(choice => <label className="choice" key={choice}>
                <input type="radio" name={`question-${item}`} checked={answers[item] === choice} disabled={submitted}
                  onChange={() => setAnswers({ ...answers, [item]: choice })} />{choice}
              </label>)}
              {submitted && <div className="answer"><strong>{answers[item] === question.answer ? "정답" : "오답"} · {question.answer}</strong>
                {question.detail && <p>{question.detail}</p>}{kanjiNotes(question)}</div>}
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
