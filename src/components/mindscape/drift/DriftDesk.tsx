// Drift Desk: the laptop's projects as star clusters you glide between. Hover or tap for a short gist,
// click to open the project in the GitHub view. The names are real buttons, so the keyboard works too.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, Github, List, LocateFixed, Lock, Minus, Plus } from 'lucide-react';
import type { ProjectInfo } from '@/content/parse';
import { SIGNS, signOf } from '@/lib/drift-desk';
import { SafeImage } from '../SafeImage';
import { createDrift, type DriftScene, type Spot } from './scene';

const sentence = (v: string) => v.replace(/^./, c => c.toUpperCase());

function Gist({ p, onOpen }: { p: ProjectInfo; onOpen: () => void }) {
  const pictures = p.images.slice(0, 3);
  return <>
    <div className="g-top">
      <svg viewBox="-1.15 -1.15 2.3 2.3" aria-hidden>{SIGNS[signOf(p.icon)].map((line, i) => <polyline key={i} points={line.map(([x = 0, y = 0]) => `${x.toFixed(2)},${(-y).toFixed(2)}`).join(' ')} />)}</svg>
      <div><h2>{p.title}</h2>{p.kind && <small>{sentence(p.kind)}</small>}</div>
    </div>
    {p.overview && <p>{p.overview}</p>}
    {pictures.length > 0 && <div className={`g-pics g-pics-${pictures.length}`}>{pictures.map((src, i) => <SafeImage key={src} src={src} alt={`${p.title}, screenshot ${i + 1}`} fit="cover" eager />)}</div>}
    <div className="g-tech">{p.tech.map(t => <span key={t}>{t}</span>)}</div>
    <div className="g-links">
      {p.github ? <a href={p.github} target="_blank" rel="noreferrer"><Github size={15} />GitHub</a> : <span><Lock size={13} />{p.privateCode ? 'Private repository' : 'Repository link not added yet'}</span>}
      {p.demo && <a href={p.demo} target="_blank" rel="noreferrer"><ArrowUpRight size={15} />Live demo</a>}
      <button type="button" onClick={onOpen}>Open project</button>
    </div>
  </>;
}

export default function DriftDesk({ projects, shown, onOpen, onList, onFail }: { projects: ProjectInfo[]; shown: boolean; onOpen: (id: string) => void; onList: () => void; onFail: () => void }) {
  const desk = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), gist = useRef<HTMLDivElement>(null);
  const nodes = useRef<(HTMLButtonElement | null)[]>([]);
  const scene = useRef<DriftScene | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [active, setActive] = useState(-1);
  const [shownGist, setShownGist] = useState(0); // stays put while the card fades out
  const latest = useRef({ onOpen, onFail, projects }); latest.current = { onOpen, onFail, projects };

  useEffect(() => {
    const el = desk.current!;
    const place = (spots: Spot[]) => {
      const w = el.clientWidth, h = el.clientHeight;
      spots.forEach((s, i) => {
        const b = nodes.current[i]; if (!b) return;
        b.style.visibility = s.visible ? 'visible' : 'hidden'; if (!s.visible) return;
        const label = b.firstElementChild as HTMLElement;
        b.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%,-50%)`; b.style.width = b.style.height = `${(s.r * 2).toFixed(0)}px`;
        b.style.zIndex = String(Math.round(260 - s.far * 5)); b.style.pointerEvents = s.far < 2.8 ? 'none' : '';
        label.style.opacity = String(Math.min(1, s.solid * 1.15)); label.style.fontSize = `${(14.5 * Math.min(w < 350 ? 1 : 1.3, Math.max(0.84, 5.5 / s.far + 0.52))).toFixed(1)}px`;
      });
      const card = gist.current, spot = spots[scene.current?.active ?? -1]; if (!card || !spot) return;
      if (w < 640) { card.style.transform = ''; return; } // a sheet at the bottom on phones
      const cw = card.offsetWidth, ch = card.offsetHeight, gap = Math.min(spot.r * 1.12, 150);
      let x = spot.x + gap; if (x + cw > w - 14) x = spot.x - gap - cw;
      card.style.transform = `translate(${Math.max(14, Math.min(w - cw - 14, x)).toFixed(1)}px,${Math.max(h < 420 ? 8 : 66, Math.min(h - ch - (h < 420 ? 8 : 70), spot.y - ch * 0.42)).toFixed(1)}px)`;
    };
    let made: DriftScene | null = null, live = true;
    const items = latest.current.projects.map(p => ({ sign: signOf(p.icon), words: p.tech }));
    void Promise.race([document.fonts?.load('500 34px "DM Sans"'), new Promise(r => setTimeout(r, 600))]).catch(() => undefined).then(() => {
      if (!live) return;
      try { made = createDrift(el, canvas.current!, items, { onActive: i => { setActive(i); if (i >= 0) setShownGist(i); }, onOpen: i => latest.current.onOpen(latest.current.projects[i]!.id), onFrame: place }); }
      catch { latest.current.onFail(); return; }
      scene.current = made; if (!el.hidden) made.start();
    });
    return () => { live = false; clearTimeout(timer.current); made?.dispose(); scene.current = null; };
  }, []);
  useEffect(() => { if (shown) scene.current?.start(); else scene.current?.stop(); }, [shown]);

  const open = useCallback((i: number) => { clearTimeout(timer.current); scene.current?.open(i); }, []);
  const step = (d: number) => { const s = scene.current; if (!s) return; clearTimeout(timer.current); s.goTo(s.active < 0 ? (d > 0 ? 0 : projects.length - 1) : (s.active + d + projects.length) % projects.length); };
  // The card waits a moment, so passing over a project doesn't throw it in the way.
  const enter = (i: number) => { clearTimeout(timer.current); timer.current = setTimeout(() => scene.current?.setActive(i), scene.current?.active === i ? 0 : 150); };
  const leave = () => { clearTimeout(timer.current); timer.current = setTimeout(() => { if (!scene.current?.held) scene.current?.setActive(-1); }, 260); };
  const press = (e: React.MouseEvent, i: number) => {
    const s = scene.current; if (!s || (e.detail && s.dragged)) return;
    if (e.detail && s.touch && s.active !== i) s.goTo(i); else open(i); // the first tap shows the gist
  };
  const key = (e: React.KeyboardEvent) => {
    const s = scene.current; if (!s) return;
    const pan = ({ ArrowLeft: [-1.6, 0], ArrowRight: [1.6, 0], ArrowUp: [0, 1.3], ArrowDown: [0, -1.3] } as Record<string, [number, number]>)[e.key];
    if (pan) { s.pan(...pan); e.preventDefault(); } else if (e.key === '+' || e.key === '=') s.zoom(-2); else if (e.key === '-') s.zoom(2);
    else if (e.key === 'Escape' && s.active >= 0) { s.setActive(-1); e.stopPropagation(); e.nativeEvent.stopImmediatePropagation(); }
  };
  const p = projects[shownGist];

  return <div className="dd" ref={desk} hidden={!shown} onKeyDown={key}>
    <canvas ref={canvas} aria-hidden onClick={() => { if (!scene.current?.dragged) { clearTimeout(timer.current); scene.current?.setActive(-1); } }} />
    <div className="dd-nodes">
      {projects.map((q, i) => <button key={q.id} type="button" ref={b => { nodes.current[i] = b; }} className={`dd-node ${active === i ? 'is-on' : ''}`} aria-label={`${q.title}. Open project`}
        onPointerEnter={e => { if (e.pointerType === 'mouse' && !e.buttons) enter(i); }} onPointerLeave={e => { if (e.pointerType === 'mouse') leave(); }}
        onFocus={e => { if (e.currentTarget.matches(':focus-visible')) scene.current?.goTo(i); }} onClick={e => press(e, i)}><span>{q.short ?? q.title}</span></button>)}
    </div>
    <div className={`dd-gist dd-ui ${active >= 0 ? 'is-in' : ''}`} ref={gist} role="group" aria-label="About this project" inert={active < 0} onPointerEnter={() => clearTimeout(timer.current)} onPointerLeave={e => { if (e.pointerType === 'mouse') leave(); }}>
      {p && <Gist p={p} onOpen={() => open(shownGist)} />}
    </div>
    <div className="dd-top dd-ui"><b>Drift Desk</b><button type="button" className="dd-pill" onClick={onList}><List size={16} />GitHub view</button></div>
    <div className="dd-bot dd-ui">
      <button type="button" className="dd-pill dd-square" aria-label="Previous project" onClick={() => step(-1)}><ChevronLeft size={18} /></button>
      <button type="button" className="dd-pill dd-square" aria-label="Next project" onClick={() => step(1)}><ChevronRight size={18} /></button>
      <p><span className="dd-wide">Drag to drift. Scroll to fly towards the cursor. Click a project to open it.</span><span className="dd-slim">Drag, pinch or tap</span></p>
      <button type="button" className="dd-pill dd-square dd-wide" aria-label="Move back" onClick={() => scene.current?.zoom(4)}><Minus size={16} /></button>
      <button type="button" className="dd-pill dd-square dd-wide" aria-label="Move closer" onClick={() => scene.current?.zoom(-4)}><Plus size={16} /></button>
      <button type="button" className="dd-pill dd-square" aria-label="Back to the middle" onClick={() => scene.current?.home()}><LocateFixed size={17} /></button>
    </div>
  </div>;
}
