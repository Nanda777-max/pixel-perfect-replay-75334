import { describe, it, expect, vi } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import { educationResults } from '@/lib/education';
import EducationResults from '@/components/mindscape/EducationResults';
import { education } from '@/content/education';

const today = new Date('2026-12-23T12:00:00Z');

describe('the education frame', () => {
  it('reads the marks from education.ts', () => {
    const [master, btech] = educationResults(today);
    expect(master).toMatchObject({ title: 'Master of Data Science', from: 'July 2025', to: 'June 2027', ongoing: true, mark: { name: 'WAM', value: '79', grade: 'Distinction' } });
    expect(btech).toMatchObject({ title: 'B.Tech, Electronics & Communication Engineering', award: 'Honours', ongoing: false, mark: { name: 'CGPA', value: '9.39', outOf: '10' } });
  });
  it('lists as many High Distinctions as it counts', () => {
    const [master, btech] = educationResults(today);
    expect(master!.highs).toHaveLength(Number(master!.highCount));
    expect(master!.highs).toEqual(['Machine Learning', 'Data Processing for Big Data (Apache Spark)', 'Foundations of Data Science', 'Python Programming', 'Databases', 'User Interface Design & Usability']);
    expect(btech!.highs).toEqual([]);
  });
  it('does not repeat a High Distinction in the rest of the coursework', () => {
    expect(educationResults(today)[0]!.coursework).toEqual(['Statistical Data Modelling', 'Data Wrangling', 'Data Exploration & Visualisation', 'IT Research & Innovation Methods']);
  });
  it('leaves no fact out, and shows no brief references or unsupplied lines', () => {
    const [master, btech] = educationResults(today);
    expect(master!.facts).toEqual(['The World Cup predictor grew out of a Statistical Data Modelling assignment idea.']);
    expect(btech!.facts).toHaveLength(3);
    expect(JSON.stringify([master, btech])).not.toMatch(/§|PLACEHOLDER|monash\.jpg/);
  });
  it('works out how far through the degree today is', () => {
    const at = (iso: string) => educationResults(new Date(iso))[0]!.progress;
    expect(at('2025-07-01T00:00:00Z')).toBe(0);
    expect(at('2026-07-01T00:00:00Z')).toBeCloseTo(0.5, 2);
    expect(at('2026-12-23T12:00:00Z')).toBeCloseTo(0.74, 2);
    expect([at('2020-01-01T00:00:00Z'), at('2030-01-01T00:00:00Z')]).toEqual([0, 1]);
  });
  it('copes with a degree that has no marks yet', () => {
    const [d] = educationResults(today, 'Diploma of Testing, Some College, Perth, Australia, Jan 2030 – Dec 2031');
    expect(d).toMatchObject({ title: 'Diploma of Testing', mark: undefined, highs: [], highCount: undefined, coursework: [], facts: [] });
  });
  it('shows every degree, its marks and its High Distinctions', () => {
    const onClose = vi.fn();
    render(<EducationResults onClose={onClose} />);
    const dialog = screen.getByRole('dialog', { name: 'Always learning' });
    for (const t of ['Master of Data Science', 'B.Tech, Electronics & Communication Engineering', '6 High Distinctions so far']) expect(within(dialog).getByRole('heading', { name: t })).toBeTruthy();
    expect(within(dialog).getAllByRole('listitem').length).toBeGreaterThanOrEqual(6);
    expect(dialog.textContent).toContain('Graduating June 2027');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(education.text).toContain('WAM 79');
  });
});
