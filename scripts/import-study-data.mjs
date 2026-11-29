import { readFile, writeFile, copyFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const args = process.argv.slice(2);
const source = resolve(args.find(arg => arg !== "--toeic-only") ?? "../LOL.HISTORY/Data");
const target = resolve("public/data");
await mkdir(target, { recursive: true });
const read = async file => JSON.parse(await readFile(resolve(source, file + ".json"), "utf8"));
const write = (name, value) => writeFile(resolve(target, name + ".json"), JSON.stringify(value) + "\n");
const toeic = await read("toeic-core");
const coreCards = toeic.map(row => ({ id: row.word, group: row.topic, prompt: row.word, answer: row.meaning, detail: row.usage }));
const additionalCards = (await readFile(new URL("./toeic-additions.tsv", import.meta.url), "utf8"))
  .trim().split(/\r?\n/).map((line, index) => {
    const [group, prompt, answer, detail, extra] = line.split("\t");
    if (!group || !prompt || !answer || !detail || extra !== undefined)
      throw new Error(`Invalid TOEIC card at line ${index + 1}`);
    return { id: prompt, group, prompt, answer, detail };
  });
const toeicCards = [...coreCards, ...additionalCards];
const normalizedIds = toeicCards.map(card => card.id.normalize("NFKC").toLowerCase().trim());
if (new Set(normalizedIds).size !== normalizedIds.length) {
  throw new Error("Duplicate TOEIC vocabulary IDs");
}
await write("toeic", { cards: toeicCards });
const toeicAttribution = await readFile(resolve(source, "toeic-attribution.txt"), "utf8");
await writeFile(resolve(target, "toeic-attribution.txt"), toeicAttribution.trimEnd() + "\n\n" +
  "STUDY-LINK 웹 단어장 추가 카드의 한국어 풀이와 용례는 직접 작성했습니다.\n" +
  "학습 단어장 구성 참고: https://www.dokjongban.com/voca-rank20-mem/\n" +
  "독종반의 순위, 단어 목록, 번역 및 예문은 재배포하지 않습니다.\n");
if (args.includes("--toeic-only")) process.exit(0);

const history = await read("history");
const theory = await read("theory");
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
await write("jlpt", {
  cards: [...japaneseCards, ...conversations],
});
for (const file of ["jlpt-attribution.txt", "jlpt-edrdg-jmDict.html",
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
