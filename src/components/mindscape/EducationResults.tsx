// The education frame, opened: the marks first, so they can be read in a few seconds.
// The newest degree takes the light side, earlier ones the dark side. The text is in src/content/education.ts.
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { sections } from '@/content/room';
import { educationResults, type DegreeResults } from '@/lib/education';
import { useDialog } from '@/hooks/use-dialog';

function Mark({ mark }: { mark: NonNullable<DegreeResults['mark']> }) {
  return <p className="ed-mark"><b>{mark.value}{mark.outOf && <small>/{mark.outOf}</small>}</b><span>{mark.name}{mark.grade && `, a ${mark.grade} average`}</span></p>;
}

function Current({ degree: d }: { degree: DegreeResults }) {
  return <div className="ed-main">
    <h2>{d.title}</h2>
    <p className="ed-place">{d.award && `${d.award}. `}{d.organisation}, {d.location}</p>
    {d.ongoing && <div className="ed-time"><i aria-hidden><b style={{ width: `${Math.round(d.progress * 100)}%` }} /></i><span>{d.from}</span><span>Graduating {d.to}</span></div>}
    {!d.ongoing && <p className="ed-place">{d.from} to {d.to}</p>}
    <div className="ed-results">
      {d.mark && <Mark mark={d.mark} />}
      {d.highs.length > 0 && <div className="ed-highs">
        <h3>{d.highCount && <b>{d.highCount} </b>}High Distinctions{d.ongoing && ' so far'}</h3>
        <ul>{d.highs.map(h => <li key={h}><Check size={12} strokeWidth={3} aria-hidden />{h}</li>)}</ul>
        {d.coursework.length > 0 && <details><summary>See more coursework</summary><p>{d.coursework.join(', ')}</p></details>}
      </div>}
    </div>
    {d.facts.map(f => <p key={f} className="ed-fact">{f}</p>)}
  </div>;
}

function Earlier({ degree: d }: { degree: DegreeResults }) {
  return <article>
    <h2>{d.title}</h2>
    <p className="ed-place">{d.award && `${d.award}. `}{d.organisation}, {d.location}</p>
    <p className="ed-place">{d.from} to {d.to}</p>
    {d.mark && <Mark mark={d.mark} />}
    {d.facts.length > 0 && <ul>{d.facts.map(f => <li key={f}>{f}</li>)}</ul>}
  </article>;
}

export default function EducationResults({ onClose }: { onClose: () => void }) {
  const [today] = useState(() => new Date());
  const [current, ...earlier] = useMemo(() => educationResults(today), [today]);
  const dialog = useDialog<HTMLElement>();
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key); }, [onClose]);
  return <div className="fv-shade" onClick={onClose}>
    <section ref={dialog} tabIndex={-1} className="ed-window" role="dialog" aria-modal="true" aria-label={sections.find(s => s.id === 'education')?.title ?? 'My education'} onClick={e => e.stopPropagation()}>
      <Button variant="ghost" className="ed-back" onClick={onClose}><ArrowLeft />Back to the room</Button>
      <Button variant="ghost" size="icon" className="ed-close" aria-label="Close" onClick={onClose}><X /></Button>
      {current && <Current degree={current} />}
      {earlier.length > 0 && <div className="ed-earlier"><div>{earlier.map(d => <Earlier key={d.title} degree={d} />)}</div></div>}
    </section>
  </div>;
}
