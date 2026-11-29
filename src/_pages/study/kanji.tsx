import { useState } from "react";

export type Kanji = { huneum: string; composition?: string; related: string[] };

export function KanjiExplanation({ word, notes }: { word: string; notes: Record<string, Kanji> }) {
  const characters = Array.from(new Set(Array.from(word).filter(letter => /\p{Script=Han}/u.test(letter))));
  const [selected, setSelected] = useState("");
  if (!characters.length) return null;
  const active = selected || characters.find(letter => notes[letter]) || characters[0];
  const note = notes[active];
  const related = (note?.related ?? []).filter(letter => notes[letter] && !characters.includes(letter));
  const viewingRelated = selected && !characters.includes(selected);

  function characterButton(letter: string) {
    return <button key={letter} type="button" className="secondary" lang="ja" aria-pressed={active === letter}
      onClick={() => setSelected(letter)}>{letter}</button>;
  }

  return <section className="kanji-panel" aria-label="한자 풀이">
    {characters.length > 1 && <div className="kanji-links" aria-label="단어 속 한자">{characters.map(characterButton)}</div>}
    <div className="kanji-entry" aria-live="polite">
      <div><strong lang="ja">{active}</strong> <span>{note?.huneum || "훈음 자료 없음"}</span></div>
      {note?.composition && <p><b>글자 구성</b> · {note.composition}</p>}
    </div>
    {(related.length > 0 || viewingRelated) && <div className="kanji-links" aria-label="연관 한자">
      {related.length > 0 && <><span>연관 한자</span>{related.map(characterButton)}</>}
      {viewingRelated && <button type="button" className="secondary"
        onClick={() => setSelected("")}>원래 한자</button>}
    </div>}
  </section>;
}
