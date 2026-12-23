// "My world, in words": the short, readable version of the room, below it on the home page.
// Every line comes from src/content, so editing a content file updates this too.
import { ArrowUpRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { parseAbout, parseEducation, parseExperience, parseProjects, parseResearch, type TimelineEntry } from '@/content/parse';
import { sections, type Section } from '@/content/room';

const about = parseAbout(), { projects } = parseProjects(), experience = parseExperience(), education = parseEducation(), research = parseResearch();

function Timeline({ entries }: { entries: TimelineEntry[] }) {
  return <>{entries.map(e => <li key={e.title + e.dates}><h4>{e.title}</h4><small>{e.organisation} · {e.dates}{e.status ? ` (${e.status})` : ''}</small>{e.details[0] && <p>{e.details[0]}</p>}</li>)}</>;
}

export default function InWords({ onSelect }: { onSelect: (id: Section) => void }) {
  const group = (id: Section, children: ReactNode) => {
    const s = sections.find(x => x.id === id); if (!s) return null;
    return <section className="in-words-group"><h3>{s.title}</h3><ul>{children}</ul><Button variant="ghost" size="sm" onClick={() => onSelect(id)}>Open {s.object.charAt(0).toLowerCase() + s.object.slice(1)}<ArrowUpRight aria-hidden /></Button></section>;
  };
  return <section className="in-words" aria-labelledby="in-words-title">
    <div className="in-words-about">
      <h2 id="in-words-title">My world, in words.</h2>
      {about.headline && <p className="in-words-lead">{about.headline}</p>}
      {about.bio && <p>{about.bio}</p>}
      {about.lookingFor && <p><strong>Currently looking for:</strong> {about.lookingFor}</p>}
      {about.basedIn && <p><strong>Based in:</strong> {about.basedIn}</p>}
    </div>
    <div className="in-words-groups">
      {group('projects', projects.map(p => <li key={p.id}><h4>{p.title}</h4>{p.overview && <p>{p.overview}</p>}{p.github && <a className="mr-4" href={p.github} target="_blank" rel="noreferrer">See the code on GitHub</a>}{p.demo && <a href={p.demo} target="_blank" rel="noreferrer">Open the website</a>}</li>))}
      {group('experience', <Timeline entries={experience} />)}
      {group('education', <Timeline entries={education} />)}
      {research.title && group('research', <li><h4>{research.title}</h4><small>{research.heading}</small>{research.summary && <p>{research.summary}</p>}{research.link && <a href={research.link} target="_blank" rel="noreferrer">Read it on IEEE Xplore</a>}</li>)}
    </div>
  </section>;
}
