// "My journey": a map of the places I have lived, with the study and work that happened in each.
// Everything comes from src/content/{education,experience,journey}.ts.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { sections } from '@/content/room';
import { arc, buildJourney, fitMap, landPath, type JourneyChapter, type JourneyEntry } from '@/lib/journey';
import { loadCountries, type CountryFeature } from '@/lib/countries';
import { useDialog } from '@/hooks/use-dialog';
import { useSize } from '@/hooks/use-size';

const sentence = (v: string) => v.replace(/^./, c => c.toUpperCase());

function Map({ chapters, open, onOpen }: { chapters: JourneyChapter[]; open: string | null; onOpen: (name: string) => void }) {
  const [ref, { w, h }] = useSize<HTMLDivElement>();
  const [land, setLand] = useState<CountryFeature[]>([]);
  // Without the country outlines the route and the names still show.
  useEffect(() => { let live = true; loadCountries().then(f => { if (live) setLand(f); }).catch(() => undefined); return () => { live = false; }; }, []);
  const map = useMemo(() => {
    const stops = chapters.flatMap(c => (c.place ? [{ name: c.name, place: c.place }] : [])).reverse(); // oldest first
    if (!w || !h || !stops.length) return null;
    const project = fitMap(stops.map(s => s.place), w, h);
    const pins = stops.map(s => ({ name: s.name, label: s.place.label ?? 'right', at: project(s.place.lon, s.place.lat) }));
    return { project, pins, legs: pins.slice(1).map((p, i) => arc(pins[i]!.at, p.at)) };
  }, [chapters, w, h]);
  const outline = useMemo(() => (map && land.length ? landPath(land, map.project, w, h) : ''), [map, land, w, h]);
  const line = w > 480 ? 4 : 2.6;
  return <div className="jm-map" ref={ref}>
    {map && <>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
        {outline && <path className="jm-land" d={outline} />}
        {/* The dotted route is uncovered by a solid line drawn along the same path. */}
        <mask id="jm-route" maskUnits="userSpaceOnUse" x="0" y="0" width={w} height={h}>{map.legs.map((d, i) => <path key={d} className="jm-reveal" d={d} pathLength={1} strokeWidth={line * 3} style={{ animationDelay: `${0.6 + i * 0.7}s` }} />)}</mask>
        <g mask="url(#jm-route)">{map.legs.map(d => <path key={d} className="jm-leg" d={d} strokeWidth={line} strokeDasharray={`1 ${line * 3}`} />)}</g>
      </svg>
      {map.pins.map(p => <button key={p.name} type="button" className={`jm-pin jm-pin-${p.label}`} style={{ left: p.at[0], top: p.at[1] }} aria-label={`Show ${p.name}`} aria-pressed={open === p.name} onClick={() => onOpen(p.name)}><i /><span>{p.name}</span></button>)}
    </>}
  </div>;
}

function More({ entry }: { entry: JourneyEntry }) {
  return <>
    {entry.details.length > 0 && <ul>{entry.details.map(d => <li key={d}>{d}</li>)}</ul>}
    {entry.tools.length > 0 && <p><b>Tools</b> {entry.tools.join(', ')}</p>}
    {entry.coursework.length > 0 && <p><b>Selected coursework</b> {entry.coursework.join(', ')}</p>}
  </>;
}

function Entry({ entry }: { entry: JourneyEntry }) {
  const study = entry.kind === 'study';
  return <article className={`jm-entry jm-${entry.kind}`}>
    <h4>{entry.title}</h4>
    <p className="jm-sub">{entry.organisation}, {entry.remote && 'remote, '}{entry.when}</p>
    {entry.note && <p className="jm-sub">{sentence(entry.note)}</p>}
    {study && entry.figures.map(f => <p key={f.label} className="jm-fact">{f.value} {f.label}{entry.ongoing && ' so far'}</p>)}
    {!study && entry.figures.length > 0 && <dl className="jm-figures">{entry.figures.map(f => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl>}
    {entry.figures.length > 0
      ? <details><summary>More about this {study ? 'degree' : 'role'}</summary><div className="jm-more"><More entry={entry} /></div></details>
      : <div className="jm-more"><More entry={entry} /></div>}
  </article>;
}

export default function JourneyMap({ onClose }: { onClose: () => void }) {
  const chapters = useMemo(() => buildJourney(), []);
  const [open, setOpen] = useState<string | null>(chapters[0]?.name ?? null);
  const dialog = useDialog<HTMLElement>(); const list = useRef<HTMLDivElement>(null);
  const title = sections.find(s => s.id === 'experience')?.title ?? 'My journey so far';
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key); }, [onClose]);
  // A place chosen on the map may sit below the fold of the list.
  const fromMap = (name: string) => { setOpen(name); requestAnimationFrame(() => list.current?.querySelector(`[data-place="${CSS.escape(name)}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })); };
  return <div className="fv-shade" onClick={onClose}>
    <section ref={dialog} tabIndex={-1} className="jm-window" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
      <div className="jm-chart">
        <Map chapters={chapters} open={open} onOpen={fromMap} />
        <Button variant="ghost" className="jm-back" onClick={onClose}><ArrowLeft />Back to the room</Button>
        <h2>{title}</h2>
      </div>
      <Button variant="ghost" size="icon" className="jm-close" aria-label="Close" onClick={onClose}><X /></Button>
      <div className="jm-list" ref={list}>
        {chapters.map(c => <section key={c.name} className={`jm-chapter ${open === c.name ? 'is-open' : ''}`} data-place={c.name}>
          <h3><button type="button" aria-expanded={open === c.name} onClick={() => setOpen(open === c.name ? null : c.name)}>{c.name}<span>{c.years}</span></button></h3>
          {open === c.name
            ? <div className="jm-entries">{c.entries.map(e => <Entry key={`${e.organisation}-${e.dates}`} entry={e} />)}</div>
            : <ul className="jm-brief">{c.entries.map(e => <li key={`${e.organisation}-${e.dates}`}>{e.title} at {e.organisation}{e.remote && ', remote'}</li>)}</ul>}
        </section>)}
      </div>
    </section>
  </div>;
}
