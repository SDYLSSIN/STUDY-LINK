import { useState } from "react";

export type Kanji = {
  koreanMeaning?: string; koreanReading?: string; onReading?: string; kunReading?: string; related?: string[];
};

const wordComposition: Record<string, string> = {
  "会う": "会는 만난다는 뜻을 담고, う는 동사 어미입니다.",
  "朝ごはん": "朝(아침)와 ごはん(밥·식사)을 합쳐 ‘아침 식사’를 뜻합니다.",
  "学校": "学(배움)과 校(학교)가 합쳐져 ‘학교’를 뜻합니다.",
  "日本": "日(해)과 本(근원)이 결합된 이름으로, 단어 뜻은 ‘일본’입니다.",
  "日本語": "日本(일본)에 語(언어)를 붙여 ‘일본어’를 뜻합니다.",
  "時間": "時(때)와 間(사이)이 합쳐져 ‘시간’을 뜻합니다.",
  "電車": "電(전기)과 車(차량)가 합쳐져 전기로 움직이는 ‘전철’을 뜻합니다.",
  "電話": "電(전기)과 話(이야기)가 결합해 ‘전화’를 뜻합니다.",
  "毎日": "毎(매번)와 日(날)이 합쳐져 ‘매일’을 뜻합니다.",
  "食べる": "食은 먹는다는 뜻을 담고, べる는 한자 뒤에 붙는 가나입니다.",
  "嫌": "꺼리거나 마음에 들지 않는다는 뜻으로, 이 단어는 いや라고 읽습니다.",
};

export function KanjiExplanation({ word, reading, notes, examples }: {
  word: string; reading?: string; notes: Record<string, Kanji>; examples: Record<string, string[]>;
}) {
  const characters = Array.from(new Set(Array.from(word).filter(letter => /\p{Script=Han}/u.test(letter))));
  const [selected, setSelected] = useState("");
  if (!characters.length) return null;
  const active = selected || characters[0];
  const note = notes[active];
  const extra = (note?.related ?? []).filter(letter => !characters.includes(letter));
  const otherExamples = (examples[active] ?? []).filter(example => example !== word);
  const companions = Array.from(new Set(otherExamples.flatMap(example => Array.from(example))
    .filter(letter => /\p{Script=Han}/u.test(letter) && letter !== active && !characters.includes(letter) && !extra.includes(letter))))
    .slice(0, 6);
  const parts = word.match(/\p{Script=Han}|[^\p{Script=Han}]+/gu) ?? [word];
  return <section className="kanji-panel" aria-label="한자 풀이">
    <h3>한자 풀이</h3>
    <p><strong>단어 구성</strong> · <span lang="ja">{parts.join(" + ")}</span>
      {reading && <> → <span lang="ja">{reading}</span></>}</p>
    {wordComposition[word] && <p>{wordComposition[word]}</p>}
    <ul className="kanji-parts">{characters.map(letter => <li key={letter}>
      <strong lang="ja">{letter}</strong> · {notes[letter]?.koreanMeaning || "한국어 뜻 자료 없음"}
    </li>)}</ul>
    <div className="kanji-links" aria-label="단어 속 한자">{characters.map(letter =>
      <button key={letter} type="button" className="secondary" lang="ja" aria-pressed={active === letter}
        onClick={() => setSelected(letter)}>{letter}</button>)}</div>
    <div className="kanji-entry" aria-live="polite">
      <h4 lang="ja">{active}</h4>
      <dl>
        <dt>한국어 뜻</dt><dd>{note?.koreanMeaning || "한국어 뜻 자료 없음"}</dd>
        {note?.koreanReading && <><dt>한국 한자음</dt><dd>{note.koreanReading}</dd></>}
        {note?.onReading && <><dt>일본어 음독</dt><dd lang="ja">{note.onReading}</dd></>}
        {note?.kunReading && <><dt>일본어 훈독</dt><dd lang="ja">{note.kunReading}</dd></>}
        {otherExamples.length > 0 && <><dt>같은 한자가 든 단어</dt><dd lang="ja">{otherExamples.join(" · ")}</dd></>}
      </dl>
    </div>
    {extra.length > 0 && <div className="kanji-links"><strong>연관 한자</strong>{extra.map(letter =>
      <button key={letter} type="button" className="secondary" lang="ja" onClick={() => setSelected(letter)}>{letter}</button>)}</div>}
    {companions.length > 0 && <div className="kanji-links"><strong>다른 단어에서 함께 쓰이는 한자</strong>{companions.map(letter =>
      <button key={letter} type="button" className="secondary" lang="ja" onClick={() => setSelected(letter)}>{letter}</button>)}</div>}
    <a className="kanji-source" href={`https://ko.wiktionary.org/wiki/${encodeURIComponent(active)}`}
      target="_blank" rel="noreferrer">한국어 위키낱말사전에서 {active} 더 보기 ↗</a>
  </section>;
}
