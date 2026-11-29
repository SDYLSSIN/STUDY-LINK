import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const folder = resolve(process.argv[2] ?? "");
if (!process.argv[2]) throw new Error("응답 파일 폴더를 지정해 주세요.");
const read = path => JSON.parse(readFileSync(path, "utf8").replace(/^\uFEFF/, ""));
const revisions = new Map();
for (const file of ["jlpt-questions", "jlpt-n1-questions", "jlpt-level-questions"]) {
  for (const q of read(new URL(`../public/data/${file}.json`, import.meta.url))) {
    const revision = createHash("sha256").update(JSON.stringify([q.group, q.kind ?? "", q.passage ?? "",
      q.prompt, q.answer, q.choices])).digest("hex");
    revisions.set(q.id, { question: q, revision, selections: q.choices.map(() => 0) });
  }
}

const seen = new Set();
const durations = new Map();
let invalidFiles = 0;
let obsoleteOrInvalidItems = 0;
for (const file of readdirSync(folder).filter(name => name.endsWith(".json"))) {
  let record;
  try { record = read(join(folder, file)); }
  catch { invalidFiles++; continue; }
  if (record?.schema !== 1 || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(record.attempt) ||
    !Number.isInteger(record.durationSeconds) || record.durationSeconds < 0 ||
    !Array.isArray(record.items) || record.items.length < 1 || record.items.length > 200) {
    invalidFiles++;
    continue;
  }
  if (seen.has(record.attempt)) continue;
  seen.add(record.attempt);
  const itemIds = new Set();
  const accepted = [];
  for (const item of record.items) {
    const entry = revisions.get(item?.id);
    if (!entry || itemIds.has(item.id) || entry.revision !== item.revision ||
      !Number.isInteger(item.selected) || item.selected < 0 || item.selected >= entry.selections.length ||
      item.correct !== (entry.question.choices[item.selected] === entry.question.answer)) {
      obsoleteOrInvalidItems++;
      continue;
    }
    itemIds.add(item.id);
    entry.selections[item.selected]++;
    accepted.push(entry.question.group);
  }
  if (accepted.length === record.items.length) {
    const levels = new Set(accepted);
    const key = `${levels.size === 1 ? accepted[0] : "mixed"}-${accepted.length}`;
    const bucket = durations.get(key) ?? [];
    bucket.push(record.durationSeconds);
    durations.set(key, bucket);
  }
}

const questions = [...revisions].flatMap(([id, { question, selections }]) => {
  const responses = selections.reduce((sum, count) => sum + count, 0);
  if (!responses) return [];
  const correctIndex = question.choices.indexOf(question.answer);
  const accuracy = selections[correctIndex] / responses;
  const flags = [];
  if (responses >= 20) {
    if (accuracy >= .9) flags.push("too-easy-review");
    if (accuracy <= .3) flags.push("too-hard-or-ambiguous-review");
    if (selections.some((count, index) => index !== correctIndex && count === 0)) flags.push("unused-distractor-review");
  }
  return [{ id, level: question.group, kind: question.kind, responses, correct: selections[correctIndex],
    accuracy: Number(accuracy.toFixed(3)), correctIndex, selections, flags }];
});

console.log(JSON.stringify({
  attempts: seen.size, invalidFiles, obsoleteOrInvalidItems, minimumResponsesForReview: 20,
  questions: questions.sort((a, b) => b.flags.length - a.flags.length || b.responses - a.responses),
  durationByLevelAndSize: [...durations].map(([set, values]) => {
    values.sort((a, b) => a - b);
    const middle = Math.floor(values.length / 2);
    return { set, attempts: values.length,
      medianSeconds: values.length % 2 ? values[middle] : (values[middle - 1] + values[middle]) / 2 };
  }),
}, null, 2));
