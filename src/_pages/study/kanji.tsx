import { useState } from "react";

export type Kanji = {
  huneum: string; reading?: string; representative?: string; koreanPronunciation?: string;
  japaneseMeaning?: string; translatedMeaning?: boolean; composition?: string; related: string[];
};

export function KanjiExplanation({ word, notes, openCard }: {
  word: string; notes: Record<string, Kanji>; openCard: (letter: string) => void;
}) {
  const characters = Array.from(new Set(Array.from(word).filter(letter => /\p{Script=Han}/u.test(letter))));
  const [selected, setSelected] = useState("");
  if (!characters.length) return null;
  const active = selected || characters.find(letter => notes[letter]) || characters[0];
  const note = notes[active];
  const related = (note?.related ?? []).filter(letter => notes[letter] && !characters.includes(letter));
  function characterButton(letter: string) {
    return <button key={letter} type="button" className="secondary" lang="ja" aria-pressed={active === letter}
      onClick={() => setSelected(letter)}>{letter}</button>;
  }

  return <section className="kanji-panel" aria-label="한자 풀이">
    {characters.length > 1 && <div className="kanji-links" aria-label="단어 속 한자">{characters.map(characterButton)}</div>}
    <div className="kanji-entry" aria-live="polite">
      <div><strong lang="ja">{active}</strong> <span>{note?.huneum || "훈음 자료 없음"}</span>
        {note?.reading && <span className="reading-note" lang="ja">{note.reading}</span>}</div>
      {note?.composition && <p><b>글자 구성</b> · {note.composition}</p>}
    </div>
    {related.length > 0 && <div className="kanji-links" aria-label="연관 한자">
      <span>연관 한자</span>{related.map(letter => <button key={letter} type="button" className="secondary"
        lang="ja" onClick={() => openCard(letter)}>{letter}</button>)}
    </div>}
  </section>;
}
