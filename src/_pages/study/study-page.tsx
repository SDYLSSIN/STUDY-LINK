"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { KanjiExplanation, type Kanji } from "./kanji";
import { interfaceCopy } from "./interface-copy";

const subjects = {
  history: { name: "한국사", mobileName: "한국사", caption: "시대별 이론과 문제", symbol: "史" },
  toeic: { name: "영어 TOEIC", mobileName: "영어", caption: "업무 상황별 핵심 어휘", symbol: "Aa" },
  jlpt: { name: "일본어 JLPT", mobileName: "일본어", caption: "급수별 어휘와 상황별 회화", symbol: "あ" },
  korean: { name: "韓国語", mobileName: "韓国語", caption: "単語・日常会話", symbol: "한" },
};
type Subject = keyof typeof subjects;
type Card = { id: string; group: string; prompt: string; answer: string; hint?: string; detail?: string;
  pronunciation?: string; aliases?: string[]; kind?: string; passage?: string; hanja?: string };
type Practice = Card & { choices: string[] };
type CardMark = "mastered" | "unmastered";
type CardMarks = Partial<Record<Subject, Record<string, CardMark>>>;
const cardMarksKey = "study-link:card-marks";
const hideMasteredKey = "study-link:hide-mastered";

function readPersonalJlptQuestions(text: string): Practice[] {
  const rows: unknown = JSON.parse(text.replace(/^\uFEFF/, ""));
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > 250) throw new Error("Invalid question count");
  return rows.map((row, index) => {
    if (!row || !/^N[1-5]$/.test(row.group) || typeof row.kind !== "string" ||
      typeof row.prompt !== "string" || !row.prompt.trim() || typeof row.passage !== "string" ||
      typeof row.detail !== "string" || typeof row.answer !== "string" ||
      !Array.isArray(row.choices) || row.choices.length !== 4 ||
      !row.choices.every((choice: unknown) => typeof choice === "string" && choice.trim()) ||
      new Set(row.choices).size !== 4 || !row.choices.includes(row.answer)) throw new Error("Invalid question");
    const { group, kind, prompt, passage, answer, choices, detail } = row;
    return { id: `local-jlpt-${index + 1}`, group, kind, prompt, passage, answer, choices, detail };
  });
}
type Chapter = { Number: number; Title: string; Overview: string; Sections: { Title: string; Text: string }[] };
type Deck = { cards: Card[]; chapters?: Chapter[]; kanji?: Record<string, Kanji> };
type Mode = "study" | "exam" | "questions" | "review" | "theory";
type Question = { card: Card; choices: string[] };
type PracticeExport = { schema: 1; attempt: string; durationSeconds: number; items: {
  id: string; revision: string; selected: number; correct: boolean;
}[] };
type Attempt = { subject: Subject; correct: number; total: number; date: string; mode?: Mode };
type Bookmark = { subject: Subject; mode: Mode; scope: string; cardId: string; chapterIndex: number; letter: string };
type ReturnCard = Pick<Bookmark, "mode" | "scope" | "cardId" | "letter"> & {
  search: string; exam: Question[]; answers: Record<number, string>; submitted: boolean; revealed: boolean;
};
const allowedModes: Mode[] = ["study", "theory", "exam", "questions", "review"];
const isJlptLevel = (group: string) => /^N[1-5]$/.test(group);
const supportsQuestions = (subject: Subject) => subject === "jlpt" || subject === "korean";
const isQuestionScope = (subject: Subject, group: string) => subject === "korean" ? group === "基礎単語" : isJlptLevel(group);
const normalized = (text: string) => text.normalize("NFKC").toLowerCase().trim()
  .replace(/[ァ-ヶ]/gu, kana => String.fromCharCode(kana.charCodeAt(0) - 0x60));
const compact = (text: string) => normalized(text).replace(/[\s\p{P}]/gu, "");
const modes = ["study", "theory", "exam"] as const;

function shuffle<T>(items: T[]) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy;
}

function selectJlptPractice(cards: Practice[], length: number): Practice[] {
  const sections: Practice[][] = [[], [], []];
  for (const card of shuffle(cards)) {
    const kind = card.kind ?? "";
    const section = /독해|정보 검색/.test(kind) ? 2 : /문법|문장 배열|글의 흐름/.test(kind) ? 1 : 0;
    sections[section].push(card);
  }
  const selected: Practice[] = [];
  while (selected.length < length && sections.some(section => section.length > 0)) {
    for (const section of sections) {
      const card = section.pop();
      if (card) selected.push(card);
      if (selected.length === length) break;
    }
  }
  return selected;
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

function readBookmark(bookmarkCookie: string): Bookmark | undefined {
  try {
    const saved = document.cookie.split("; ").find(cookie => cookie.startsWith(bookmarkCookie + "="));
    if (!saved) return;
    const value: Bookmark = JSON.parse(decodeURIComponent(saved.slice(bookmarkCookie.length + 1)));
    if (!Object.hasOwn(subjects, value.subject) || !allowedModes.includes(value.mode)) return;
    return {
      ...value,
      mode: (value.mode === "theory" && value.subject !== "history") ||
        (value.mode === "questions" && !supportsQuestions(value.subject)) ? "study" : value.mode,
      scope: typeof value.scope === "string" ? value.scope.slice(0, 80) : "",
      cardId: typeof value.cardId === "string" ? value.cardId.slice(0, 80) : "",
      chapterIndex: Number.isInteger(value.chapterIndex) ? Math.max(0, value.chapterIndex) : 0,
      letter: value.subject === "jlpt" && value.mode === "study" && /^\p{Script=Han}$/u.test(value.letter) ? value.letter : "",
    };
  } catch { return; }
}

function writeBookmark(name: string, bookmark: Bookmark) {
  try {
    const path = location.pathname.replace(/index\.html$/, "");
    document.cookie = `${name}=${encodeURIComponent(JSON.stringify(bookmark))}; Max-Age=31536000; Path=${path}; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  } catch { /* Browsing remains available when cookies are blocked. */ }
}

function progressCookie(subject: Subject, mode: Mode, scope?: string) {
  const prefix = `study_link_progress_${subject}_${mode}`;
  return scope === undefined ? prefix : `${prefix}_${encodeURIComponent(scope)}`;
}

export function StudyPage({ japaneseEdition = false, editionUrls, children }: {
  japaneseEdition?: boolean; editionUrls: { ko: string; ja: string }; children?: ReactNode;
}) {
  const groupId = useId();
  const copy = interfaceCopy[japaneseEdition ? "ja" : "ko"];
  const bookmarkCookie = japaneseEdition ? "study_link_bookmark_ja" : "study_link_bookmark";
  const latestKey = japaneseEdition ? "study-link:latest-ja" : "study-link:latest";
  const defaultSubject = japaneseEdition ? "korean" : "history";
  const dataPath = japaneseEdition ? "../data/" : "data/";
  const [subject, setSubject] = useState<Subject>(defaultSubject);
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
  const [personalQuestions, setPersonalQuestions] = useState<Practice[]>([]);
  const [personalImportError, setPersonalImportError] = useState(false);
  const practiceStarted = useRef<number | null>(null);
  const [practiceFinished, setPracticeFinished] = useState<{ attempt: string; durationSeconds: number } | null>(null);
  const [practiceExportError, setPracticeExportError] = useState(false);
  const [cardMarks, setCardMarks] = useState<CardMarks>({});
  const [cardView, setCardView] = useState<CardMark | "all">("all");
  const [hideMastered, setHideMastered] = useState(false);

  useEffect(() => {
    setWrong(readSaved("study-link:wrong", {}));
    setLatest(readSaved<Attempt | undefined>(latestKey, undefined));
    setShowAnswers(readSaved<boolean>("study-link:show-answers", true) !== false);
    setCardMarks(readSaved<CardMarks>(cardMarksKey, {}));
    setHideMastered(readSaved(hideMasteredKey, false));
    const saved = readBookmark(bookmarkCookie);
    const params = new URLSearchParams(location.search);
    const requested = params.get("study");
    if (!japaneseEdition && (requested === "history" || requested === "toeic" || requested === "jlpt")) {
      const requestedScope = params.get("scope") ?? "";
      const scoped = (requested === "history" && ["고려", "조선"].includes(requestedScope)) ||
        (requested === "jlpt" && isJlptLevel(requestedScope));
      const targetScope = scoped ? requestedScope : "";
      const progress = readBookmark(progressCookie(requested, "study", targetScope));
      setSubject(requested); setScope(targetScope); setCardId(progress?.cardId ?? "");
      history.replaceState(history.state, "", location.pathname + location.hash);
    } else if (saved && (saved.subject === "korean") === japaneseEdition) {
      setSubject(saved.subject); setMode(saved.mode); setScope(saved.scope);
      setCardId(saved.cardId); setIndex(saved.chapterIndex); setLetter(saved.letter);
    }
    setBookmarkReady(true);
  }, [bookmarkCookie, japaneseEdition, latestKey]);

  useEffect(() => {
    if (!bookmarkReady) return;
    const controller = new AbortController();
    async function load<T>(file: string): Promise<T> {
      const response = await fetch(new URL(`${dataPath}${file}.json`, document.baseURI), { signal: controller.signal });
      if (!response.ok) throw new Error("학습 자료를 불러오지 못했습니다.");
      return response.json();
    }
    const cards = load<Deck>(subject);
    const completeDeck = subject === "jlpt"
      ? Promise.all([cards, load<Record<string, Kanji>>("kanji-reference").catch(() => ({})),
        load<Card[]>("jlpt-enrichment").catch(() => [])])
        .then(([data, kanji, enrichment]) => {
          const existing = new Set(data.cards.map(card => card.prompt.normalize("NFKC")));
          return { ...data, kanji, cards: [...data.cards, ...enrichment.filter(card => !existing.has(card.prompt.normalize("NFKC")))] };
        })
      : cards;
    completeDeck.then(data => { if (!controller.signal.aborted) setDeck(data); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    if (supportsQuestions(subject)) {
      const questions = load<Practice[]>(subject + "-questions");
      const bank = subject === "jlpt"
        ? Promise.all([questions, load<Practice[]>("jlpt-n1-questions"), load<Practice[]>("jlpt-level-questions")])
          .then(([base, n1, levels]) => [...base, ...n1, ...levels])
        : questions;
      bank.then(data => { if (!controller.signal.aborted) setPractice(data); })
        .catch(() => { if (!controller.signal.aborted) setPracticeFailed(true); });
    }
    return () => controller.abort();
  }, [subject, bookmarkReady, dataPath]);

  const allCards = deck?.cards ?? [];
  const groups = Array.from(new Set(allCards.map(card => card.group))).filter(group => mode !== "questions" || isQuestionScope(subject, group));
  const cards = scope ? allCards.filter(card => card.group === scope) : allCards;
  const searchTerms = normalized(search).split(/\s+/u).filter(Boolean);
  const compactQuery = compact(search);
  const matchingCards = mode === "study" && searchTerms.length > 0 ? cards.map(card => {
    const huneum = deck?.kanji ? Array.from(card.prompt, letter => deck.kanji?.[letter]?.huneum).join(" ") : "";
    const pronunciation = [card.pronunciation, card.hint, ...(card.aliases ?? [])].filter((value): value is string => Boolean(value)).map(compact);
    const text = normalized([card.prompt, card.answer, card.pronunciation, card.hint, card.detail, card.hanja, huneum, ...(card.aliases ?? [])]
      .filter(Boolean).join(" "));
    let score = searchTerms.every(term => text.includes(term)) ? 1 : 0;
    if (compactQuery) {
      if (pronunciation.some(value => value.includes(compactQuery))) score = 2;
      if (pronunciation.includes(compactQuery) || compact(card.prompt) === compactQuery || compact(card.answer) === compactQuery) score = 3;
    }
    return { card, score };
  }).filter(result => result.score > 0).sort((left, right) => right.score - left.score).map(result => result.card) : cards;
  const practiceCards = practice.filter(card => !scope || card.group === scope);
  const subjectMarks = cardMarks[subject];
  const shownCards = mode === "review" ? [...cards, ...practiceCards].filter(card => (wrong[subject] ?? []).includes(card.id)) :
    mode === "study" && !returnCards.length ? matchingCards.filter(item => cardView === "all"
      ? !hideMastered || subjectMarks?.[item.id] !== "mastered"
      : subjectMarks?.[item.id] === cardView) : matchingCards;
  const cardIndex = Math.max(0, shownCards.findIndex(item => item.id === cardId));
  const card = shownCards[cardIndex];
  const chapterIndex = index < (deck?.chapters?.length ?? 0) ? index : 0;
  const chapter = deck?.chapters?.[chapterIndex];
  const letterNote = mode === "study" && letter ? deck?.kanji?.[letter] : undefined;
  const correct = exam.filter((question, item) => answers[item] === question.card.answer).length;
  const personalExam = exam[0]?.card.id.startsWith("local-jlpt-");
  const isExam = mode === "exam" || mode === "questions";
  const inExamMenu = isExam || mode === "review";
  const questionSizes = mode === "questions" && subject === "jlpt" ? [5, 10, 20, 40, 50, 100, 200] : [5, 10, 20];
  const questionCounts = questionSizes.filter(count => count <= (mode === "questions" ? practiceCards.length : cards.length));
  const examLength = questionCounts.includes(length) ? length : (questionCounts[0] ?? 0);
  const fullAuthoredSet = subject === "jlpt" && isJlptLevel(scope) && examLength === (scope === "N1" ? 200 : 40)
    ? practiceCards.filter(card => card.id.startsWith(`jlpt-${scope.toLowerCase()}-authored-`)) : [];
  const savedCardId = cardId || ((mode === "study" || mode === "review") && !letter ? card?.id ?? "" : "");

  useEffect(() => {
    if (!bookmarkReady || !deck || search.trim() || returnCards.length || (mode === "study" && cardView !== "all")) return;
    const bookmark: Bookmark = { subject, mode, scope, cardId: savedCardId, chapterIndex: index, letter };
    writeBookmark(bookmarkCookie, bookmark);
    writeBookmark(progressCookie(subject, mode), bookmark);
    writeBookmark(progressCookie(subject, mode, scope), bookmark);
  }, [bookmarkReady, bookmarkCookie, deck, subject, mode, scope, savedCardId, index, letter, search, returnCards.length, cardView]);

  function markCard(item: Card, mark: CardMark) {
    const latest = readSaved<CardMarks>(cardMarksKey, cardMarks);
    const nextSubject = { ...latest[subject] };
    const nextMark = nextSubject[item.id] === mark ? undefined : mark;
    if (nextMark) nextSubject[item.id] = nextMark;
    else delete nextSubject[item.id];
    const next = { ...latest, [subject]: nextSubject };
    setCardMarks(next);
    writeSaved(cardMarksKey, next);
    const staysVisible = cardView === "all" ? !hideMastered || nextMark !== "mastered" : nextMark === cardView;
    if (!returnCards.length && !staysVisible) {
      setCardId(shownCards[cardIndex + 1]?.id ?? shownCards[cardIndex - 1]?.id ?? "");
      setRevealed(false);
    }
  }

  function reset() {
    practiceStarted.current = null;
    setPracticeFinished(null);
    setPracticeExportError(false);
    setIndex(0); setCardId(""); setLetter(""); setRevealed(false); setExam([]); setAnswers({}); setSubmitted(false);
  }

  function restoreProgress(target: Subject, targetMode: Mode, targetScope?: string) {
    const saved = readBookmark(progressCookie(target, targetMode, targetScope));
    setScope(targetScope ?? saved?.scope ?? "");
    setIndex(saved?.chapterIndex ?? 0);
    setCardId(saved?.cardId ?? "");
  }

  function chooseSubject(value: Subject) {
    if (subject === value) return;
    reset(); setSearch(""); setReturnCards([]); setDeck(undefined); setFailed(false); setPractice([]); setPracticeFailed(false);
    restoreProgress(value, "study");
    setCardView("all");
    setMode("study"); setSubject(value);
  }

  function chooseMode(value: Mode) {
    if (value === mode) return;
    const previousMode = readBookmark(progressCookie(subject, value));
    const targetScope = value === "theory" ? "" :
      previousMode?.scope ?? (value === "questions" && !isQuestionScope(subject, scope) ? "" : scope);
    reset(); setSearch(""); setReturnCards([]); setMode(value);
    restoreProgress(subject, value, targetScope);
  }

  function submit() {
    if (personalExam) {
      setSubmitted(true);
      window.scrollTo({ top: 0 });
      return;
    }
    const ids = new Set(wrong[subject] ?? []);
    exam.forEach(({ card }, item) => {
      if (answers[item] === card.answer) ids.delete(card.id);
      else ids.add(card.id);
    });
    const nextWrong = { ...wrong, [subject]: [...ids] };
    const result = { subject, correct, total: exam.length, date: new Date().toISOString(), mode };
    if (subject === "jlpt" && mode === "questions" && practiceStarted.current !== null && typeof crypto.randomUUID === "function") {
      setPracticeFinished({ attempt: crypto.randomUUID(),
        durationSeconds: Math.round((performance.now() - practiceStarted.current) / 1000) });
    }
    setWrong(nextWrong); setLatest(result); setSubmitted(true);
    writeSaved("study-link:wrong", nextWrong);
    writeSaved(latestKey, result);
    window.scrollTo({ top: 0 });
  }

  async function downloadPracticeResult() {
    if (!practiceFinished) return;
    const finished = practiceFinished;
    setPracticeExportError(false);
    try {
      const items = await Promise.all(exam.map(async ({ card }, item) => {
        const question = card as Practice;
        const signature = JSON.stringify([card.group, card.kind ?? "", card.passage ?? "",
          card.prompt, card.answer, question.choices]);
        const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(signature));
        const revision = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
        const selected = question.choices.indexOf(answers[item]);
        if (selected < 0) throw new Error("Invalid practice choice");
        return { id: card.id, revision, selected, correct: answers[item] === card.answer };
      }));
      const result: PracticeExport = { schema: 1, ...finished, items };
      const url = URL.createObjectURL(new Blob([JSON.stringify(result, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "studylink-jlpt-practice.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch {
      setPracticeExportError(true);
    }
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

  function openKoreanCard(next: Card) {
    setReturnCards(previous => [...previous, { mode, scope, search, cardId: card?.id ?? cardId, letter,
      exam, answers, submitted, revealed }]);
    reset(); setMode("study"); setScope(""); setSearch(""); setRevealed(true);
    setCardId(next.id);
  }

  function koreanHanja(card: Card) {
    if (!japaneseEdition || !card.hanja) return null;
    const related = allCards.filter(other => other.id !== card.id && other.hanja &&
      Array.from(card.hanja!).some(character => other.hanja!.includes(character))).slice(0, 4);
    return <section className="kanji-panel" aria-label="漢字語">
      <strong>漢字語</strong> <span lang="ko">{card.hanja}</span>
      {related.length > 0 && <div className="kanji-links">
        <span>同じ漢字を含む単語</span>{related.map(other => <button key={other.id} type="button" className="secondary"
          lang="ko" onClick={() => openKoreanCard(other)}>{other.prompt}</button>)}
      </div>}
    </section>;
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
      <button className="secondary" disabled={current === 0} onClick={() => move(current - 1)}>{copy.previous}</button>
      <div className="page-number">
        <input key={`${current}-${total}`} type="text" inputMode="numeric" enterKeyHint="go" aria-label={copy.page}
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
      <button className="secondary" disabled={current + 1 >= total} onClick={() => move(current + 1)}>{copy.next}</button>
    </div>;
  }

  return <div lang={japaneseEdition ? "ja" : "ko"}>
    <header className="site-header"><div className="shell header-row">
      <a className="brand" href="./"><span>SL</span> STUDY-LINK</a>
        <select className="language-select" aria-label={japaneseEdition ? "表示言語" : "표시 언어"}
          value={japaneseEdition ? "ja" : "ko"} onChange={event => {
            const explicitIndex = location.origin === new URL(editionUrls.ja).origin ||
              location.hostname === "d3ohnwj8w5a11y.cloudfront.net";
            location.assign(event.target.value === "ja" ? (explicitIndex ? "ja/index.html" : "ja/") : "../");
          }}>
          <option value="ko" lang="ko">한국어</option>
          <option value="ja" lang="ja">日本語</option>
        </select>
    </div></header>
    <main className="shell">
      {japaneseEdition ? <h1 className="edition-heading">韓国語を学ぶ</h1> : <>
      <h1 className="edition-heading">한국사·TOEIC·JLPT 무료 학습</h1>
      <div className="subjects" aria-label="학습 과목">{(["history", "toeic", "jlpt"] as Subject[]).map(key =>
        <button key={key} className="subject" aria-label={subjects[key].name} aria-pressed={subject === key} onClick={() => chooseSubject(key)}>
          <span className="symbol" aria-hidden="true">{subjects[key].symbol}</span>
          <span className="subject-detail"><strong>{subjects[key].name}</strong><small>{subjects[key].caption}</small></span>
          <strong className="subject-compact">{subjects[key].mobileName}</strong>
        </button>)}</div></>}
      <section className="workspace" aria-label={subjects[subject].name}>
        <nav className="tabs" aria-label={copy.studyMode}>{modes
          .filter(item => item !== "theory" || subject === "history")
          .map(item => <button key={item} aria-pressed={item === "exam" ? inExamMenu : mode === item}
            onClick={() => { if (item !== "exam" || !inExamMenu) chooseMode(item); }}>{copy[item]}</button>)}</nav>
        {inExamMenu && !exam.length && <nav className="exam-types" aria-label={copy.examMenu}>
          <button type="button" className="secondary" aria-pressed={mode === "exam"} onClick={() => chooseMode("exam")}>
            {supportsQuestions(subject) ? copy.words : copy.takeExam}
          </button>
          {supportsQuestions(subject) && <button type="button" className="secondary" aria-pressed={mode === "questions"}
            onClick={() => chooseMode("questions")}>{subject === "jlpt" ? "JLPT 모의문제" : copy.questions}</button>}
          <button type="button" className="secondary" aria-pressed={mode === "review"} onClick={() => chooseMode("review")}>{copy.review}</button>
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
            <span>{copy.autoAnswer}</span>
          </button>
          <small>{copy.autoAnswerHelp}</small>
        </div>}
        {mode !== "theory" && !exam.length && <div className={mode === "study" ? "study-filters" : "filter"}>
          <div className="scope-field">
          <label htmlFor={groupId}>{mode === "study" ? copy.scope : copy.studyScope}</label>
          <select id={groupId} value={scope} onChange={event => {
            reset(); setReturnCards([]); restoreProgress(subject, mode, event.target.value);
          }}>
            <option value="">{copy.all}</option>
            {subject === "jlpt" ? <>
              {groups.some(group => !isJlptLevel(group)) && <optgroup label="상황별 회화">
                {groups.filter(group => !isJlptLevel(group)).map(group => <option key={group}>{group}</option>)}
              </optgroup>}
              <optgroup label="JLPT 급수">{groups.filter(isJlptLevel).map(group => <option key={group}>{group}</option>)}</optgroup>
            </> : groups.map(group => <option key={group}>{group}</option>)}
          </select>
          </div>
        {mode === "study" && <div className="card-search" role="search">
          <label htmlFor={`${groupId}-search`}>{copy.search}</label>
          <input type="search" id={`${groupId}-search`} value={search} placeholder={copy.placeholder}
            onChange={event => {
              const value = event.target.value;
              setSearch(value); setLetter(""); setReturnCards([]); setRevealed(false);
              if (value.trim()) setCardId("");
              else restoreProgress(subject, mode, scope);
            }} />
        </div>}
        </div>}
        {mode === "study" && <div className="card-status-toolbar">
          <label htmlFor={`${groupId}-card-view`}>{copy.cardStatus}</label>
          <select id={`${groupId}-card-view`} value={cardView} onChange={event => {
            const view = event.target.value as CardMark | "all";
            setCardView(view); setLetter(""); setReturnCards([]); setRevealed(false);
            if (view === "all" && !search.trim()) restoreProgress(subject, mode, scope);
          }}>
            <option value="all">{copy.all}</option>
            <option value="mastered">{copy.mastered}</option>
            <option value="unmastered">{copy.unmastered}</option>
          </select>
          {cardView === "all" && <label className="hide-mastered">
            <input type="checkbox" checked={hideMastered} onChange={event => {
              const hidden = event.target.checked;
              setHideMastered(hidden); setRevealed(false);
              writeSaved(hideMasteredKey, hidden);
            }} />
            {copy.hideMastered}
          </label>}
        </div>}
        {failed ? <p role="alert">{copy.loadFailed}</p> : !deck ? <p role="status">{copy.loading}</p> : <>
          {!letterNote && (mode === "study" || mode === "review") && card && navigation(shownCards.length)}
          {mode === "study" && searchTerms.length > 0 && <p className="search-count" role="status">
            {japaneseEdition ? `検索結果 ${shownCards.length.toLocaleString()}件` : `검색 결과 ${shownCards.length.toLocaleString()}개`}</p>}
          {mode === "study" && (returnCards.length > 0 || letterNote) && <div className="related-navigation">
            <button type="button" className="secondary" onClick={() => backToCard()}>
              {japaneseEdition ? "前のカードへ" : returnCards.length > 0 ? "이전 카드로" : "단어장으로"}</button>
            {returnCards.length > 0 && <button type="button" className="secondary" onClick={() => backToCard(true)}>
              {japaneseEdition ? "元のカードへ" : "원래 카드로"}</button>}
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
            <article className="card">
              <div className="study-card-header"><small>{card.group}</small>
                {mode === "study" && <div className="card-mark-buttons" role="group" aria-label={copy.cardStatus}>
                  <button type="button" aria-label={copy.markMastered} title={copy.markMastered}
                    aria-pressed={subjectMarks?.[card.id] === "mastered"} onClick={() => markCard(card, "mastered")}>O</button>
                  <button type="button" aria-label={copy.markUnmastered} title={copy.markUnmastered}
                    aria-pressed={subjectMarks?.[card.id] === "unmastered"} onClick={() => markCard(card, "unmastered")}>X</button>
                </div>}
              </div>
              <h2 lang={japaneseEdition ? "ko" : undefined}>{card.prompt}</h2>{card.hint && <p>
              <span lang={subject === "jlpt" ? "ja" : undefined}>{card.hint}</span>
              {card.pronunciation && <span className="reading-note">{card.pronunciation}</span>}</p>}
              {card.passage && <p lang={japaneseEdition ? "ko" : "ja"} className="passage">{card.passage}</p>}
              {showAnswers || revealed ? <div className="answer" aria-live="polite"><strong>{card.answer}</strong>{card.detail && <p>{card.detail}</p>}{kanjiNotes(card)}{koreanHanja(card)}</div>
                : <button className="primary" onClick={() => setRevealed(true)}>{copy.reveal}</button>}
            </article>
          </> : <p>{mode === "review" ? copy.emptyReview : matchingCards.length > 0 ? copy.emptyStatus : copy.emptySearch}</p>)}
          {mode === "theory" && chapter && <>
            <div className="filter"><label htmlFor={`${groupId}-chapter`}>찾아보기</label><select id={`${groupId}-chapter`} value={chapterIndex}
              onChange={event => setIndex(Number(event.target.value))}>{deck.chapters?.map((item, position) =>
                <option key={item.Number} value={position}>{item.Number}장 {item.Title}</option>)}</select></div>
            <article className="card"><h2>{chapter.Number}장 {chapter.Title}</h2><p>{chapter.Overview}</p>
              {chapter.Sections.map(section => <section key={section.Title}><h3>{section.Title}</h3><p>{section.Text}</p></section>)}
            </article>{navigation(deck.chapters?.length ?? 0)}
          </>}
          {isExam && (!exam.length ? <>
            <h2>{japaneseEdition ? (mode === "questions" ? "韓国語の問題演習" : copy.words) :
              mode === "questions" ? "JLPT 모의문제" : subject === "jlpt" ? "JLPT 단어 시험" : copy.examHeading}</h2>
            {mode === "questions" ? <>
              {japaneseEdition && <p>語彙・文法・読解の練習問題です。提出後に日本語の解説を確認できます。</p>}
              {subject === "jlpt" && <details className="guide-section">
                <summary>내 JLPT 문제 풀기</summary>
                <p>문제 파일을 선택하면 파일에 적힌 순서대로 풀 수 있습니다. 파일은 현재 탭에서만 읽습니다.</p>
                <label htmlFor={`${groupId}-personal`}>개인용 JLPT 문제 파일</label>{" "}
                <input id={`${groupId}-personal`} type="file" accept=".json,application/json" onChange={async event => {
                  const input = event.currentTarget;
                  const file = input.files?.[0];
                  setPersonalQuestions([]);
                  setPersonalImportError(false);
                  if (!file) return;
                  try {
                    if (file.size > 2_000_000) throw new Error("File too large");
                    const questions = readPersonalJlptQuestions(await file.text());
                    if (input.files?.[0] === file) setPersonalQuestions(questions);
                  } catch {
                    if (input.files?.[0] === file) setPersonalImportError(true);
                  }
                }} />
                {personalImportError && <p role="alert">문제 파일을 읽지 못했습니다. 개인용 JLPT JSON 파일을 선택해 주세요.</p>}
                {personalQuestions.length > 0 && <p><button type="button" className="secondary"
                  onClick={() => setExam(personalQuestions.map(card => ({ card, choices: card.choices })))}>
                  개인 문제 {personalQuestions.length}개 풀기</button></p>}
              </details>}
              {practiceFailed ? <p role="alert">{copy.questionError}</p> :
                <p>{practice.length ? `${copy.selectedScope} ${practiceCards.length}${copy.unit}` : copy.questionLoad}</p>}
            </> : <p>{copy.examIntro}</p>}
            <div className="filter"><label htmlFor={`${groupId}-length`}>{copy.questionCount}</label>
              <select id={`${groupId}-length`} value={examLength} disabled={!examLength} onChange={event => setLength(Number(event.target.value))}>
                {questionCounts.map(count => <option key={count} value={count}>{count}{copy.unit}</option>)}
              </select></div>
            <button className="primary" disabled={!examLength || (mode !== "questions" && new Set(cards.map(item => item.answer)).size < 4)}
              onClick={() => {
                if (mode !== "questions") { setExam(createExam(cards, examLength)); return; }
                const selected = subject === "jlpt" && examLength <= 20
                  ? selectJlptPractice(practiceCards, examLength)
                  : shuffle(fullAuthoredSet.length === examLength ? fullAuthoredSet : practiceCards).slice(0, examLength);
                if (subject === "jlpt") practiceStarted.current = performance.now();
                setExam(selected.map(card => ({ card, choices: shuffle(card.choices) })));
              }}>{copy.examStart}</button>
            {latest?.subject === subject && (latest.mode ?? "exam") === mode && <p className="muted">{copy.latest} {latest.correct} / {latest.total}</p>}
          </> : <>
            {submitted && <div className="answer"><h2>{copy.result} {correct} / {exam.length}</h2>
              {!personalExam && <><button className="secondary" onClick={() => chooseMode("review")}>{copy.review}</button>{" "}</>}
              <button className="secondary" onClick={reset}>{copy.newExam}</button>
              {!personalExam && subject === "jlpt" && mode === "questions" && practiceFinished && <details>
                <summary>문제 개선에 참여하기</summary>
                <p>문항별 선택지와 정오답, 시험 전체 시간을 파일로 저장합니다. 이름과 계정 정보는 포함되지 않으며 사이트에서 자동으로 전송하지 않습니다.</p>
                <button type="button" className="secondary" onClick={downloadPracticeResult}>응답 파일 다운로드</button>
                {practiceExportError && <p role="alert">응답 파일을 저장하지 못했습니다. 다시 시도해 주세요.</p>}
              </details>}
            </div>}
            {exam.map(({ card: question, choices }, item) => <fieldset key={question.id}>
              <legend>{item + 1}. <span lang={japaneseEdition && !question.kind ? "ko" :
                /^jlpt-n[1-5]-authored-/.test(question.id) ? "ja" : undefined}>{question.prompt}</span></legend>{question.hint && <p>{question.hint}</p>}
              {question.kind && <small>{question.group} · {question.kind}</small>}
              {question.passage && <p lang={japaneseEdition ? "ko" : "ja"} className="passage">{question.passage}</p>}
              {choices.map(choice => <label className="choice" key={choice}>
                <input type="radio" name={`question-${item}`} checked={answers[item] === choice} disabled={submitted}
                  onChange={() => setAnswers({ ...answers, [item]: choice })} />
                <span lang={personalExam || /^jlpt-n[1-5]-authored-/.test(question.id) ? "ja" : undefined}>{choice}</span>
              </label>)}
              {submitted && <div className="answer"><strong>{answers[item] === question.answer ? copy.correct : copy.incorrect} · {question.answer}</strong>
                {question.detail && <p>{question.detail}</p>}{kanjiNotes(question)}{koreanHanja(question)}</div>}
            </fieldset>)}
            {!submitted && <button className="primary" disabled={Object.keys(answers).length !== exam.length}
              onClick={submit}>{copy.submit} ({Object.keys(answers).length}/{exam.length})</button>}
          </>)}
        </>}
      </section>
      {children}
      <footer className="footer"><div><strong>STUDY-LINK</strong><p>{copy.footer}</p>
        <a href={`${dataPath}${japaneseEdition ? "korean-credits.txt" : "credits.txt"}`}>{copy.source}</a>{" · "}
        <a href={japaneseEdition ? editionUrls.ko : editionUrls.ja}
          lang={japaneseEdition ? "ko" : "ja"}>{japaneseEdition ? "한국어판" : "日本語版"}</a></div>
        <div><a href="mailto:eodbs0324@gmail.com">{copy.partner}</a><p>{copy.donation}</p></div></footer>
    </main>
  </div>;
}
