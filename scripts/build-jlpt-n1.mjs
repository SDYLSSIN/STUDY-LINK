import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";

const source = name => new URL(`./jlpt-${name}.tsv`, import.meta.url);
const data = name => new URL(`../public/data/${name}.json`, import.meta.url);
const read = (name, columns) => readFileSync(source(name), "utf8").trimEnd().split(/\r?\n/).map((line, index) => {
  const fields = line.split("\t");
  assert.ok(fields.length === columns && fields.every(field => field.trim()),
    `${name}, line ${index + 1}: expected ${columns} columns`);
  return fields;
});
const write = (name, value) => writeFileSync(data(name), JSON.stringify(value, null, 2) + "\n");
const vocab = read("n1-vocabulary", 5);
const readings = JSON.parse(readFileSync(new URL("./jlpt-reading-distractors.json", import.meta.url), "utf8")).N1;
assert.equal(readings.length, vocab.length);
const questions = [];
const add = (kind, passage, prompt, answer, distractors, detail) => {
  const choices = [answer, ...distractors];
  assert.equal(new Set(choices).size, 4, `Duplicate choices: ${passage}`);
  questions.push({ id: `jlpt-n1-authored-${questions.length + 1}`, group: "N1", kind, passage, prompt, answer, choices, detail });
};

for (const [index, [word, reading, meaning, sentence, definition]] of vocab.entries()) {
  assert.equal(sentence.split("【】").length, 2);
  add("한자 읽기", `【${word}】`, "この言葉の読み方はどれか。",
    reading, readings[index], `${word}（${reading}）는 ‘${meaning}’라는 뜻입니다.`);
  const peers = vocab.slice(Math.floor(index / 5) * 5, Math.floor(index / 5) * 5 + 5)
    .filter(row => row[0] !== word).slice(0, 3);
  if (index < 30 && index % 2 === 0) {
    add("문맥 어휘", sentence.replace("【】", "（　）"), "（　）に入る最も適切な言葉はどれか。",
      word, peers.map(row => row[0]), `${word}（${reading}）는 ‘${meaning}’입니다. 일본어 뜻풀이: ${definition}。`);
  } else {
    add("유의어", sentence.replace("【】", `【${word}】`), `【${word}】に最も近い意味のものはどれか。`,
      definition, peers.map(row => row[4]), `${word}（${reading}）의 뜻은 ‘${meaning}’입니다.`);
  }
}

for (const [sentence, answer, a, b, c, detail] of read("n1-grammar", 6)) {
  add("문법", sentence, "（　）に入る最も適切な表現はどれか。", answer, [a, b, c], detail);
}
for (const [sentence, a, b, c, d, detail] of read("n1-order", 6)) {
  add("문장 배열", sentence, "四つを並べ替えたとき、★に入るものはどれか。", c, [a, b, d],
    `완성 문장: ${sentence.replace("＿＿ ＿＿ ★ ＿＿", a + b + c + d)} ${detail}`);
}
const shortReading = read("n1-reading", 13).slice(0, -2);
const longReading = read("n1-long-reading", 13);
for (const [rawPassage, promptA, answerA, a, b, c, detailA, promptB, answerB, d, e, f, detailB] of [...shortReading, ...longReading]) {
  const passage = rawPassage.replaceAll("\\n", "\n");
  const extended = passage !== rawPassage;
  const kind = extended ? (passage.length >= 800 ? "장문 독해" : "중문 독해") : passage.startsWith("Ａ：") ? "비교 독해" : passage.includes("案内。")
    || passage.includes("受講料は") || passage.includes("利用する方へ") ? "정보 검색" : "독해";
  add(kind, passage, promptA, answerA, [a, b, c], detailA);
  add(kind, passage, promptB, answerB, [d, e, f], detailB);
  if (extended) {
    for (const question of questions.slice(-2))
      question.id = question.id.replace("jlpt-n1-authored-", "jlpt-n1-authored-long-");
  }
}
assert.equal(questions.length, 200);
assert.equal(new Set(questions.map(q => q.kind + q.prompt + q.passage)).size, questions.length);
write("jlpt-n1-questions", questions);

const vocabularyCards = JSON.parse(readFileSync(data("jlpt"), "utf8")).cards;
const existing = new Set(vocabularyCards.map(card => card.prompt.normalize("NFKC")));
const levelVocabulary = JSON.parse(readFileSync(new URL("./jlpt-level-practice-source.json", import.meta.url), "utf8"));
const levelContexts = JSON.parse(readFileSync(new URL("./jlpt-level-contexts.json", import.meta.url), "utf8"));
const examples = JSON.parse(readFileSync(new URL("./jlpt-vocabulary-examples.json", import.meta.url), "utf8"));
const candidates = [...vocab.map(([word, reading, meaning, sentence]) =>
  ["N1", word, reading, meaning, sentence.replace("【】", word)]), ...read("attachment-vocabulary", 4),
  ...Object.entries(levelVocabulary).flatMap(([group, { v }]) => v.map(([word, reading, meaning], index) =>
    [group, word, reading, meaning, levelContexts[group][index].replace("（　）", word)])),
  ...read("mock-vocabulary", 4)];
const extra = [];
for (const [group, prompt, hint, answer, originalDetail] of candidates) {
  const key = prompt.normalize("NFKC");
  if (existing.has(key)) continue;
  existing.add(key);
  const detail = examples[prompt]?.join("\n") ?? originalDetail;
  extra.push({ id: `jlpt-enrichment-${prompt}`, group, prompt, hint, answer, ...(detail ? { detail } : {}) });
}
write("jlpt-enrichment", extra);
console.log(`N1 questions: ${questions.length}, JLPT enrichment: ${extra.length}`);
