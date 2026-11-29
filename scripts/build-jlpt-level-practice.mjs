import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";

const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8"));
const source = read("./jlpt-level-practice-source.json");
const contexts = read("./jlpt-level-contexts.json");
const questions = [];

for (const [group, deck] of Object.entries(source)) {
  const before = questions.length;
  const add = (kind, passage, prompt, answer, others, detail) => {
    const choices = [answer, ...others];
    assert.equal(new Set(choices).size, 4, `Repeated choice: ${group} ${passage}`);
    assert.ok([passage, prompt, detail, ...choices].every(value => typeof value === "string" && value.trim()));
    questions.push({ id: `jlpt-${group.toLowerCase()}-authored-${questions.length - before + 1}`,
      group, kind, passage, prompt, answer, choices, detail });
  };
  assert.equal(deck.v.length, contexts[group].length);
  for (const [index, [word, reading, meaning]] of deck.v.entries()) {
    const distractors = deck.v.filter((_, position) => position !== index)
      .sort((a, b) => Math.abs(a[1].length - reading.length) - Math.abs(b[1].length - reading.length))
      .slice(0, 3);
    const passage = contexts[group][index];
    assert.equal(passage.split("（　）").length, 2);
    add("한자 읽기", passage.replace("（　）", `【${word}】`), "【　】の言葉の読み方はどれですか。",
      reading, distractors.map(row => row[1]), `${word}（${reading}）는 ‘${meaning}’라는 뜻입니다.`);
    const boundary = { N2: 5, N3: 7, N4: 7, N5: 8 }[group];
    const peers = (index < boundary ? deck.v.slice(0, boundary) : deck.v.slice(boundary))
      .filter(row => row[0] !== word).slice(0, 3);
    add("문맥 어휘", passage, "（　）に入る言葉はどれですか。",
      word, peers.map(row => row[0]), `문맥상 ‘${meaning}’라는 뜻의 ${word}（${reading}）가 맞습니다.`);
  }
  for (const [passage, answer, a, b, c, detail] of deck.g) {
    add("문법", passage, "（　）に入る表現はどれですか。", answer, [a, b, c], detail);
  }
  for (const [passage, prompt, answer, a, b, c, detail] of deck.r) {
    add("독해", passage, prompt, answer, [a, b, c], detail);
  }
  assert.equal(questions.length - before, 40, group);
}

assert.equal(new Set(questions.map(q => q.id)).size, 160);
writeFileSync(new URL("../public/data/jlpt-level-questions.json", import.meta.url), JSON.stringify(questions, null, 2) + "\n");
