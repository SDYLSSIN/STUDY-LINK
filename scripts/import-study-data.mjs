import { readFile, writeFile, copyFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const source = resolve(process.argv[2] ?? "../LOL.HISTORY/Data");
const target = resolve("public/data");
await mkdir(target, { recursive: true });
const read = async file => JSON.parse(await readFile(resolve(source, file + ".json"), "utf8"));
const write = (name, value) => writeFile(resolve(target, name + ".json"), JSON.stringify(value) + "\n");
const history = await read("history");
const theory = await read("theory");
const toeic = await read("toeic-core");
const jlpt = await read("jlpt-vocabulary");
const kanji = new Map((await read("jlpt-kanji")).map(item => [item.literal, item]));
const editedKanji = new Map((await readFile(new URL("./kanji-ko.tsv", import.meta.url), "utf8"))
  .trim().split(/\r?\n/).map(line => {
    const [letter, koreanMeaning, related] = line.split("\t");
    return [letter, { koreanMeaning, related: related.split(" ") }];
  }));
const japaneseCards = jlpt.filter(row => row.koreanMeaning);
const notes = {};
const examples = {};
const letters = new Set(editedKanji.keys());
for (const row of japaneseCards) {
  for (const letter of new Set(Array.from(row.word).filter(char => /\p{Script=Han}/u.test(char)))) {
    letters.add(letter);
    const words = examples[letter] ??= [];
    if (words.length < 5 && !words.includes(row.word)) words.push(row.word);
  }
}
for (const letter of letters) {
  const { koreanMeaning, koreanReading, onReading, kunReading } = kanji.get(letter) ?? {};
  notes[letter] = { koreanMeaning, koreanReading, onReading, kunReading, ...editedKanji.get(letter) };
}

await write("history", {
  cards: history.filter(row => row.enabled && row.prompt && row.answer).map(row => ({
    id: String(row.id), group: row.period, prompt: row.prompt, answer: row.answer,
    detail: [row.clue, row.content, row.description].filter(Boolean).join(" "),
  })),
  chapters: theory.map(({ Number, Title, Overview, Sections }) => ({ Number, Title, Overview, Sections })),
});
await write("toeic", {
  cards: toeic.map(row => ({ id: row.word, group: row.topic, prompt: row.word, answer: row.meaning, detail: row.usage })),
});
await write("jlpt", {
  cards: japaneseCards.map(row => ({
    id: row.sourceId, group: row.level, prompt: row.word, hint: row.reading, answer: row.koreanMeaning,
    pronunciation: row.koreanReading,
  })),
  kanji: notes,
  examples,
});
for (const file of ["jlpt-attribution.txt", "toeic-attribution.txt", "jlpt-edrdg-jmDict.html",
  "jlpt-edrdg-kanjidic.html", "jlpt-edrdg-kanjidic-dtd.html", "jlpt-edrdg-license.html"]) {
  await copyFile(resolve(source, file), resolve(target, file));
}
await writeFile(resolve(target, "credits.txt"), [
  "STUDY-LINK 학습 자료",
  "한국사와 TOEIC 학습 카드는 LOL.HISTORY에서 사용한 편집 자료입니다.",
  "한국사 문제 원자료 안내: https://www.historyexam.go.kr/",
  "TOEIC 편집 및 자료 출처: ./toeic-attribution.txt",
  "JLPT 및 한자 자료 출처와 라이선스: ./jlpt-attribution.txt",
  "일부 한자의 한국어 뜻과 연관 글자는 STUDY-LINK에서 직접 편집했습니다.",
  "JLPT 데이터 및 한자 주석의 해당 파생 자료는 CC BY-SA 4.0으로 제공됩니다.",
].join("\n") + "\n");
