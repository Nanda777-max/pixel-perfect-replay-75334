import { describe, it, expect } from 'vitest';
import { parseAbout, parseProjects, parseEducation, parseExperience, parseResearch } from '@/content/parse';

describe('content parsers', () => {
  it('reads every project without inventing values', () => {
    const { projects, comingSoon } = parseProjects();
    expect(projects.map(p => p.title)).toEqual([
      'FIFA World Cup 2026 Match Outcome Predictor',
      'The Shrinking Stage',
      'Melbourne Parking Stream',
      'My Money',
      'Ocean Odyssey Database',
      'Conversational AI Chatbot (NLP and Deep Learning)',
      'IoT Health Monitoring System with ML-Based Blood Pressure Estimation',
    ]);
    expect(projects[0]?.github).toBe('https://github.com/Nanda777-max/wc26-predictor');
    expect(projects[0]?.slug).toBe('wc26-predictor');
    expect(projects[0]?.demo).toBeUndefined();
    expect(projects[0]?.results).toContain('62.5% accuracy');
    const project = (title: string) => projects.find(p => p.title.startsWith(title));
    expect(project('The Shrinking Stage')).toMatchObject({ slug: 'the-shrinking-stage', demo: 'https://nanda777-max.github.io/the-shrinking-stage/', privateCode: false });
    expect(project('The Shrinking Stage')?.images).toHaveLength(3);
    expect(project('Melbourne Parking')).toMatchObject({ slug: 'melbourne-parking-stream', privateCode: true });
    expect(project('Melbourne Parking')?.github).toBeUndefined();
    expect(project('My Money')?.demo).toBe('https://deft-kheer-b048e0.netlify.app');
    expect(project('Conversational')?.noMetrics).toBe(true);
    expect(project('Conversational')).toMatchObject({ privateCode: false });
    expect(project('Conversational')?.role).toBeUndefined();
    expect(project('Conversational')?.github).toBeUndefined();
    expect(comingSoon).toBe(0);
  });
  it('states the same facts as the CV', () => {
    const { projects } = parseProjects();
    const [worldCup, chatbot] = ['FIFA', 'Conversational'].map(t => projects.find(p => p.title.startsWith(t)));
    expect(worldCup?.results).toContain('25/32 in the knockouts');
    expect(worldCup?.results).toContain('38/72 in the group stage');
    expect(JSON.stringify([worldCup, parseAbout()])).not.toMatch(/live through/); // the API only went live during the knockouts
    expect(chatbot?.tech).toEqual(['Python', 'PyTorch', 'NLTK', 'Streamlit']);
    expect(JSON.stringify(chatbot)).not.toContain('Flask');
    expect(parseEducation()[0]?.details.join(' ')).toContain('WAM 79 (Distinction); 6 High Distinctions');
    expect(JSON.stringify(parseExperience())).not.toMatch(/production|live operational/);
  });
  it('reads education and experience headers', () => {
    const [master, btech] = parseEducation();
    expect(master).toMatchObject({ title: 'Master of Data Science', organisation: 'Monash University', location: 'Melbourne, Australia', status: 'in progress', startYear: 2025, endYear: 2027 });
    expect(master?.coursework).toContain('Machine Learning');
    expect(master?.details.join(' ')).not.toContain('§');
    expect(btech).toMatchObject({ organisation: 'TKM College of Engineering', location: 'Kollam, India' });
    const jobs = parseExperience();
    expect(jobs.map(j => j.organisation)).toEqual(['KitaHQ', 'Tata Consultancy Services', 'Evoura Technologies']);
    expect(jobs[0]?.note).toContain('TeaMWork');
    expect(jobs[1]).toMatchObject({ location: 'Kolkata, India', tools: ['Java', 'SQL', 'REST APIs'] });
  });
  it('reads research and leaves unsupplied fields empty', () => {
    const r = parseResearch();
    expect(r.link).toBe('https://ieeexplore.ieee.org/document/10528136');
    expect(r.title).toBe('Compact Diplexer Using Electromagnetic Bandgap Resonators for C and X Band Radar Systems');
    expect(r.summary).toMatch(/^A diplexer/);
    expect(r.contribution).toBeUndefined(); // still to be supplied
    expect(r.figurePath).toBe('/images/projects/ieee-figure.png');
  });
});
