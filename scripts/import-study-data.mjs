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
const n2Meanings = new Map((await readFile(new URL("./jlpt-n2-korean-additions.tsv", import.meta.url), "utf8"))
  .trim().split(/\r?\n/).map(line => line.split("\t")));
const japaneseCards = jlpt.flatMap(row => {
  const answer = row.koreanMeaning || (row.level === "N2" ? n2Meanings.get(row.word) : undefined);
  if (!answer) return [];
  return [{ id: row.sourceId, group: row.level, prompt: row.word, hint: row.ruby || row.reading, answer,
    pronunciation: row.koreanReading }];
});
const conversations = (await readFile(new URL("./japanese-conversation.tsv", import.meta.url), "utf8"))
  .trim().split(/\r?\n/).map(line => {
    const [topic, group, slug, prompt, hint, pronunciation, answer, detail, aliases] = line.split("\t");
    if (!topic || !group || !slug || !prompt || !hint || !pronunciation || !answer || !detail)
      throw new Error("Incomplete Japanese conversation card: " + line);
    return { id: "conversation-" + topic + "-" + slug, group, prompt, hint, pronunciation, answer, detail,
      aliases: aliases?.split(",").map(alias => alias.trim()) };
  });
if (new Set(conversations.map(card => card.id)).size !== conversations.length)
  throw new Error("Duplicate Japanese conversation card ID");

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
  cards: [...japaneseCards, ...conversations],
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
  "N2 추가 어휘의 표기와 읽기는 OpenJLPT 목록을 사용하고 한국어 뜻은 STUDY-LINK에서 편집했습니다.",
  "일상·연인·여행 회화는 STUDY-LINK에서 예문과 한국어 설명을 작성했습니다.",
  "회화 주제 참고: 일본국제교류기금 이로도리 https://www.irodori.jpf.go.jp/en/starter/pdf.html",
  "약속과 외출 회화 주제 참고: 일본국제교류기금 마루고토 https://marugoto.jpf.go.jp/en/teacher/qateaching/",
  "한자 훈음과 보이는 글자 구성은 STUDY-LINK에서 직접 편집했습니다.",
  "추가 한국식 훈음과 일본 글자 구성 자료: ./kanji-reference-license.txt",
  "金 훈음 참고: https://krdict.korean.go.kr/kor/dicSearch/SearchView?ParaWordNo=37203",
  "氷·冰 글자 구성 참고: https://kanjibunka.com/kanji-faq/old-faq/q0486/",
  "JLPT 데이터 및 한자 주석의 해당 파생 자료는 CC BY-SA 4.0으로 제공됩니다.",
].join("\n") + "\n");
