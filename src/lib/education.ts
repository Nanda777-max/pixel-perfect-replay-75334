// What the education frame shows, marks first. Everything is read from the text of education.ts,
// so a number changed there changes here.
import { parseEducation } from '@/content/parse';
import { FULL_MONTHS, MONTHS } from './journey';

export interface DegreeResults {
  title: string; award?: string | undefined; organisation: string; location: string;
  from: string; to: string; ongoing: boolean;
  /** How far through the degree the given day is, from 0 to 1. */
  progress: number;
  mark?: { name: string; value: string; outOf?: string | undefined; grade?: string | undefined } | undefined;
  highs: string[]; highCount?: string | undefined;
  /** The selected coursework that is not already in the list of High Distinctions. */
  coursework: string[];
  facts: string[];
}

const plain = (unit: string) => unit.replace(/\s*\([^)]*\)$/, '').toLowerCase();

export function educationResults(today: Date, text?: string): DegreeResults[] {
  return parseEducation(text).map(degree => {
    const [a, b] = [...degree.dates.matchAll(/([A-Z][a-z]{2}) (\d{4})/g)].map(m => ({ month: Math.max(0, MONTHS.indexOf(m[1]!)), year: Number(m[2]) }));
    const start = a ? Date.UTC(a.year, a.month) : 0, end = b ? Date.UTC(b.year, b.month + 1) : start;
    const award = degree.title.match(/\s*\(([^()]+)\)$/);
    const results: DegreeResults = {
      title: award ? degree.title.slice(0, award.index) : degree.title, award: award?.[1],
      organisation: degree.organisation, location: degree.location,
      from: a ? `${FULL_MONTHS[a.month]} ${a.year}` : degree.dates, to: b ? `${FULL_MONTHS[b.month]} ${b.year}` : '',
      ongoing: /in progress/i.test(degree.status ?? ''),
      progress: end > start ? Math.max(0, Math.min(1, (today.getTime() - start) / (end - start))) : 0,
      mark: undefined, highs: [], highCount: undefined, coursework: [], facts: [],
    };
    for (const fact of degree.details.flatMap(d => d.split(/;\s*/))) {
      const mark = fact.match(/^(WAM|CGPA|GPA) ([\d.]+)(?:\/([\d.]+))?(?: \(([^)]+)\))?$/);
      const count = fact.match(/^(\d+) High Distinctions?$/);
      const list = fact.match(/^High Distinctions? in (.+?)\.?$/);
      if (mark) results.mark = { name: mark[1]!, value: mark[2]!, outOf: mark[3], grade: mark[4] };
      else if (count) results.highCount = count[1];
      else if (list) results.highs = list[1]!.split(/,\s*(?:and\s+)?|\s+and\s+/);
      else results.facts.push(fact.replace(/^Academic project link:\s*/i, '').replace(/^./, c => c.toUpperCase()));
    }
    // A unit named in both lists keeps the fuller name, e.g. "(Apache Spark)", and is shown once.
    results.highs = results.highs.map(h => degree.coursework.find(c => plain(c) === plain(h)) ?? h);
    results.coursework = degree.coursework.filter(c => !results.highs.includes(c));
    return results;
  });
}
