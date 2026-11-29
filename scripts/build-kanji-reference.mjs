import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { gunzipSync } from "node:zlib";

const [, , hanjaPath, kanjiVGPath, kanjidicPath = "../LOL.HISTORY/Data/jlpt-kanji.json",
  readingScript = "../scripts/japanese-reading.js"] = process.argv;
if (!hanjaPath || !kanjiVGPath) throw new Error("Usage: node scripts/build-kanji-reference.mjs <hanja.txt> <kanjivg.xml.gz> [jlpt-kanji.json] [japanese-reading.js]");

const hangul = await readFile(hanjaPath, "utf8");
const xml = gunzipSync(await readFile(kanjiVGPath)).toString("utf8");
const deck = JSON.parse(await readFile("public/data/jlpt.json", "utf8"));
const enrichment = JSON.parse(await readFile("public/data/jlpt-enrichment.json", "utf8"));
const { hiragana, japaneseReading } = createRequire(import.meta.url)(resolve(readingScript));
const standaloneWords = new Map(deck.cards.filter(card => /^\p{Script=Han}$/u.test(card.prompt)).map(card => [card.prompt, card]));
const readings = new Map(JSON.parse(await readFile(kanjidicPath, "utf8")).map(row => {
  const spoken = value => hiragana(value ?? "").replace(/[.-]/g, "");
  const on = spoken(row.onReading?.split(", ")[0]);
  const kun = spoken(row.kunReading?.split(", ")[0]);
  const word = standaloneWords.get(row.literal);
  const representative = spoken(word?.hint) || kun || on;
  return [row.literal, {
    reading: [...new Set([on, kun].filter(Boolean))].join(" · ") || undefined,
    representative: representative || undefined,
    koreanPronunciation: (word?.pronunciation || japaneseReading(representative, "")) || undefined,
    japaneseMeaning: word?.answer || row.koreanMeaning || undefined,
    englishMeaning: row.englishMeaning || undefined,
  }];
}));
const editedMeanings = new Map((await readFile(new URL("./kanji-japanese-meanings.tsv", import.meta.url), "utf8"))
  .trim().split(/\r?\n/).map(line => line.split("\t")));
const translations = new Map(JSON.parse(await readFile(resolve(dirname(kanjidicPath), "toeic-dictionary.json"), "utf8"))
  .map(row => [row.word.toLowerCase(), row.meaning]));

function translateGloss(gloss, huneum) {
  const options = (gloss ?? "").split(", ").flatMap(term => {
    const meaning = translations.get(term.trim().toLowerCase());
    return (meaning ?? "").split(/\s+\/\s+|,\s*/u).map(value => value.trim())
      .filter(value => /^[가-힣][가-힣 ·()\s-]{0,24}$/u.test(value));
  });
  const first = options.find(option => option.length >= 2) ?? options[0];
  const hints = huneum.split(" · ").map(value => value.replace(/\s[가-힣]$/u, "").slice(0, 2))
    .filter(value => value.length === 2);
  return options.find(option => hints.some(hint => option.includes(hint))) ?? first;
}
const curated = (await readFile(new URL("./kanji-huneum.tsv", import.meta.url), "utf8")).trim().split(/\r?\n/);
const isHan = letter => /\p{Script=Han}/u.test(letter);
const letters = new Set([...deck.cards, ...enrichment].flatMap(card => Array.from(card.prompt).filter(isHan)));
const edited = new Map(curated.map(line => {
  const [letter, huneum, composition, related] = line.split("\t");
  return [letter, { huneum, composition, related: related?.split(" ").filter(Boolean) ?? [] }];
}));
for (const letter of edited.keys()) letters.add(letter);

const tags = new Map();
const positions = { left: "왼쪽", right: "오른쪽", top: "위", bottom: "아래", kamae: "바깥", tare: "위·왼쪽",
  nyou: "왼쪽·아래", kamae1: "바깥", kamae2: "안쪽" };
for (const [, hex, definition] of xml.matchAll(/<kanji id="kvg:kanji_([0-9a-f]+)">([\s\S]*?)<\/kanji>/gi)) {
  const letter = String.fromCodePoint(parseInt(hex, 16));
  if (!letters.has(letter)) continue;
  let depth = 0;
  let partial = false;
  const parts = [];
  const known = new Set();
  for (const [markup, attributes] of definition.matchAll(/<g\b([^>]*)>|<\/g>|<path\b[^>]*>/g)) {
    if (markup === "</g>") { depth--; continue; }
    if (markup.startsWith("<path")) { if (depth === 1) partial = true; continue; }
    if (++depth !== 2) continue;
    const element = attributes.match(/kvg:element="([^"]+)"/)?.[1];
    if (!element || element === letter) { partial = true; continue; }
    const original = attributes.match(/kvg:original="([^"]+)"/)?.[1];
    const position = positions[attributes.match(/kvg:position="([^"]+)"/)?.[1]];
    parts.push({ element, original, position });
    known.add(original ?? element);
  }
  if (parts.length) tags.set(letter, { parts, known, partial });
}

const glosses = new Map();
for (const line of hangul.split(/\r?\n/)) {
  const [reading, rawLetter, gloss] = line.split(":");
  if (!rawLetter || !gloss || !/^[가-힣]$/u.test(reading)) continue;
  const letter = rawLetter.normalize("NFKC");
  const label = gloss.split(",").map(item => item.trim()).find(item => item.endsWith(" " + reading) &&
    item.length <= 24 && /^[가-힣 ]+$/u.test(item));
  if (!label) continue;
  const entries = glosses.get(letter) ?? new Map();
  if (!entries.has(reading)) entries.set(reading, label);
  glosses.set(letter, entries);
}

const componentNames = new Map(Object.entries({
  人: "사람 인", 亻: "사람 인 변", 水: "물 수", 氵: "물 수, 삼수변",
  心: "마음 심", 忄: "마음 심, 심방변", "⺗": "마음 심의 아래쪽 부수 모양",
  手: "손 수", 扌: "손 수, 재방변", 火: "불 화", 灬: "불 화, 연화발",
  木: "나무 목", 日: "날 일", 月: "달 월", 肉: "고기 육",
  言: "말씀 언", 刂: "칼 도, 선칼도방", 刀: "칼 도",
  艸: "풀 초", 艹: "풀 초, 초두머리",
  竹: "대 죽", "⺮": "대 죽의 위쪽 부수 모양", 釒: "쇠 금의 부수 모양",
  礻: "보일 시의 부수 모양", 衤: "옷 의의 부수 모양", 飠: "먹을 식의 부수 모양",
  辶: "쉬엄쉬엄 갈 착, 책받침", "⻌": "쉬엄쉬엄 갈 착, 책받침",
  宀: "집 면", 冖: "덮을 멱, 민갓머리", 广: "집 엄, 엄호",
  艮: "그칠 간", 丁: "고무래 정", 青: "푸를 청", 忍: "참을 인",
  凵: "위가 열린 그릇 감", 冂: "멀 경", 囗: "에워쌀 위",
  攵: "칠 복", 巛: "내 천과 같은 계열의 모양", 彡: "터럭 삼", 厶: "사사 사",
  丶: "점 주", 癶: "등질 발, 필발머리", 犭: "개 견, 개사슴록변",
  爫: "손톱 조의 위쪽 부수 모양", "⺌": "작을 소와 닮은 위쪽 모양",
}));
const primaryHuneum = letter => edited.get(letter)?.huneum?.split(" · ")[0] ??
  glosses.get(letter.normalize("NFKC"))?.values().next().value;
const japaneseForms = new Map(Object.entries({
  尭: "堯", 斉: "齊", 売: "賣", 広: "廣", 楽: "樂", 当: "當", 専: "專", 実: "實", 曽: "曾",
}));
function describeComponent({ element, original, position }) {
  const standard = original ?? japaneseForms.get(element);
  const standardName = standard && primaryHuneum(standard);
  const name = ["阝", "⻖", "⻏"].includes(element)
    ? position === "왼쪽" || original === "阜" ? "언덕 부, 좌부변"
      : position === "오른쪽" || original === "邑" ? "고을 읍, 우부방" : undefined
    : element === "月" && original === "肉" ? "고기 육의 부수 모양"
      : componentNames.get(element) || primaryHuneum(element) || (standardName ? `${standard}, ${standardName}` : undefined);
  return [position, name ? `${element}(${name})` : element].filter(Boolean).join(" ");
}

const notes = {};
for (const letter of letters) {
  const manual = edited.get(letter);
  const structure = tags.get(letter);
  const huneum = manual?.huneum || Array.from(glosses.get(letter)?.values() ?? []).slice(0, 2).join(" · ");
  const composition = manual?.composition || (structure && (structure.partial ? "구성 일부 · " : "") +
    structure.parts.map(describeComponent).join(" · "));
  if (!huneum && !composition) continue;
  const { japaneseMeaning, englishMeaning, ...readingsForLetter } = readings.get(letter) ?? {};
  const meaning = editedMeanings.get(letter) || japaneseMeaning;
  const translatedMeaning = meaning ? undefined : translateGloss(englishMeaning, huneum);
  notes[letter] = { huneum, ...readingsForLetter, japaneseMeaning: meaning || translatedMeaning,
    translatedMeaning: translatedMeaning ? true : undefined, composition, related: manual?.related ?? [] };
}
for (const [letter, note] of Object.entries(notes)) {
  const parts = tags.get(letter)?.known;
  if (note.related.length || !parts?.size) continue;
  note.related = [...tags].filter(([other, data]) => other !== letter && notes[other]?.huneum &&
    [...parts].some(part => data.known.has(part))).slice(0, 4).map(([other]) => other);
}

await writeFile("public/data/kanji-reference.json", JSON.stringify(notes) + "\n");
const license = hangul.split(/\r?\n/).slice(0, 27).filter(line => line.startsWith("#"))
  .map(line => line.replace(/^# ?/, "")).join("\n");
await writeFile("public/data/kanji-reference-license.txt", [
  "STUDY-LINK selects the characters encountered in its JLPT study cards and supplements them with edited notes.",
  "Korean readings and glosses are adapted from LibHangul data/hanja/hanja.txt.",
  "https://github.com/libhangul/libhangul",
  license,
  "",
  "Japanese character components are adapted from KanjiVG r20260714.",
  "Copyright © 2009–2026 Ulrich Apel. CC BY-SA 3.0.",
  "https://kanjivg.tagaini.net/ | https://creativecommons.org/licenses/by-sa/3.0/",
  "Only immediate identifiable components are extracted. Korean position labels, component glosses, and related-character links are added. Shared shapes describe written form.",
  "Japanese readings and available meanings are selected from the JLPT word cards and KANJIDIC2. Additional Korean explanations are edited in STUDY-LINK. See jlpt-attribution.txt.",
  "Where a Korean explanation is unavailable, an exact English KANJIDIC2 gloss is matched to Korean translations from the English Wiktionary-derived en-ko dictionary. The resulting Korean glosses are CC BY-SA 4.0. See toeic-attribution.txt for the full en-ko notices.",
  "",
].join("\n"));
console.log(`${Object.keys(notes).length} characters; ${Object.values(notes).filter(note => note.huneum).length} Korean readings; ${Object.values(notes).filter(note => note.composition).length} compositions`);
