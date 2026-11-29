import { useId, useState } from "react";
import archive from "../../../public/data/jlpt-exam-archive.json";

const levels = ["N5", "N4", "N3", "N2", "N1"];

export function JlptExamArchive({ scope }: { scope: string }) {
  const id = useId();
  const [level, setLevel] = useState(levels.includes(scope) ? scope : "N5");
  const [year, setYear] = useState(0);
  const exams = archive.filter(exam => exam.level === level);
  const years = [...new Set(exams.map(exam => exam.year))];
  const selectedYear = years.includes(year) ? year : years[0];

  return <section className="guide-section" aria-labelledby={`${id}-title`}>
    <h3 id={`${id}-title`}>연도별 JLPT 시험 자료</h3>
    <p>TestJLPT에서 공개한 시험 목록입니다. 회차 링크는 새 탭에서 열리며, 일부 시험은 로그인이 필요하거나 유료일 수 있습니다.</p>
    <div className="filter">
      <label htmlFor={`${id}-level`}>자료 급수</label>
      <select id={`${id}-level`} value={level} onChange={event => setLevel(event.target.value)}>
        {levels.map(item => <option key={item}>{item}</option>)}
      </select>
      <label htmlFor={`${id}-year`}>시험 연도</label>
      <select id={`${id}-year`} value={selectedYear} onChange={event => setYear(Number(event.target.value))}>
        {years.map(item => <option key={item} value={item}>{item}년</option>)}
      </select>
    </div>
    <ul className="guide-links">
      {exams.filter(exam => exam.year === selectedYear).map(exam =>
        <li key={exam.url}><a href={exam.url} target="_blank" rel="noreferrer">
          {exam.level} {exam.year}년 {exam.month}월 시험 ↗
        </a></li>)}
    </ul>
  </section>;
}
