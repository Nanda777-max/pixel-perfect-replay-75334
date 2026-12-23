// The bookshelf, opened: the mahogany bookcase from the room, one category to a shelf.
// Choosing a spine lifts the book and opens its notes beside the case (a sheet on phones).
// Everything comes from src/content/books.ts. A field left empty there is simply left out here.
import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactElement } from 'react';
import { ArrowLeft, BookOpen, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { books as bookData } from '@/content/books';
import { sections } from '@/content/room';
import { existingImage } from '@/content/media';
import { arrange, bind, CLOTHS, facingWidth, filled, isReal, spineLabel, type Book, type CoverStyle, type Stood } from '@/lib/bookshelf';
import { ornamentsFor, ShelfOrnament } from './ShelfOrnament';
import { useDialog } from '@/hooks/use-dialog';
import { useMedia } from '@/hooks/use-media';
import { useSize } from '@/hooks/use-size';
import along from '@/assets/mahogany-along.webp';
import upright from '@/assets/mahogany-upright.webp';

const STILL_CHOOSING = 'A book I love goes here. Still choosing.';
/** Phones held upright: the notes slide up over the case instead of sitting beside it. */
const TALL = '(max-width:860px) and (orientation:portrait)';

/** Original cover art, drawn on a 150 × 225 board in the ink colour of the cloth. */
const ART: Record<CoverStyle, ReactElement> = {
  frame: <><path d="M11 11h128v203H11zM16 16h118v193H16z" fill="none" stroke="currentColor" /><path d="M75 44l9 14-9 14-9-14z" fill="currentColor" opacity=".85" /></>,
  moon: <><circle cx="75" cy="76" r="44" fill="currentColor" opacity=".92" /><path d="M0 96q38-20 75 0t75 0v129H0z" fill="var(--cloth)" /><path d="M0 110q38-20 75 0t75 0" fill="none" stroke="currentColor" opacity=".5" /></>,
  bars: <g fill="currentColor">{[0, 1, 2, 3, 4].map(j => <rect key={j} y={24 + j * 19} width={150 - j * 22} height="9" opacity={0.9 - j * 0.14} />)}</g>,
  arches: <g fill="none" stroke="currentColor" strokeWidth="5">{[58, 45, 32, 19].map((r, j) => <path key={r} d={`M${75 - r} 128V78a${r} ${r} 0 0 1 ${2 * r} 0V128`} opacity={0.95 - j * 0.15} />)}</g>,
  rise: <><path d="M0 128L150 34V225H0z" fill="currentColor" opacity=".1" /><path d="M0 128L150 34M0 112L118 38" stroke="currentColor" strokeWidth="2" fill="none" /><circle cx="118" cy="38" r="7" fill="currentColor" /></>,
  dots: <g fill="currentColor">{Array.from({ length: 42 }, (_, i) => <circle key={i} cx={25 + (i % 6) * 20} cy={26 + Math.floor(i / 6) * 17} r={1.6 + (((i % 6) * 3 + Math.floor(i / 6) * 5) % 5) * 1.15} />)}</g>,
  waves: <g fill="none" stroke="currentColor" strokeWidth="2.4">{[0, 1, 2, 3, 4, 5, 6].map(j => <path key={j} d={`M-5 ${34 + j * 13}q20-16 40 0t40 0 40 0 40 0`} opacity={1 - j * 0.1} />)}</g>,
};

const clothVars = (book: Book, i: number) => { const c = CLOTHS[bind(book, i).cloth]; return { '--cloth': c.bg, '--ink': c.ink } as CSSProperties; };

function Cover({ book, index }: { book: Book; index: number }) {
  const picture = existingImage(book.cover);
  if (picture) return <span className="bk-cover"><img src={picture} alt="" loading="lazy" /></span>;
  if (!isReal(book)) return <span className="bk-cover bk-cover-blank" style={clothVars(book, index)}><BookOpen strokeWidth={1.2} /></span>;
  const style = bind(book, index).cover; const n = book.title.length;
  return <span className={`bk-cover bk-cover-${style}`} style={{ ...clothVars(book, index), '--title': n <= 14 ? 23 : n <= 24 ? 19 : 16.5 } as CSSProperties}>
    <svg viewBox="0 0 150 225" aria-hidden>{ART[style]}</svg>
    <span className="bk-cover-text"><strong>{book.title}</strong>{filled(book.author) && <em>{book.author}</em>}</span>
  </span>;
}

function OnShelf({ book, stood: { index, binding, facing }, picked, onPick }: { book: Book; stood: Stood; picked: boolean; onPick: () => void }) {
  const real = isReal(book);
  const name = real ? `${book.title}${filled(book.author) ? `, by ${book.author}` : ''}` : `Book ${index + 1}, still choosing`;
  const label = real ? spineLabel(book.title, binding) : { lines: ['·  ·  ·'], size: 16 };
  return <button type="button" className={`bk-book ${facing ? 'is-facing' : `bk-spine bk-spine-${binding.pattern}`}`} aria-label={name} aria-pressed={picked} data-book={index} onClick={onPick}
    style={{ ...clothVars(book, index), width: facing ? facingWidth(binding) : binding.width, height: binding.height }}>
    {facing ? <Cover book={book} index={index} /> : <><i /><span style={{ fontSize: label.size }}>{label.lines.map(l => <b key={l}>{l}</b>)}</span></>}
  </button>;
}

interface Note { heading: string; text: string; quote?: boolean }
function notesOf(book: Book): Note[] {
  return [
    ...(filled(book.favouriteIdea) ? [{ heading: 'Favourite idea', text: `“${book.favouriteIdea}”`, quote: true }] : []),
    ...(filled(book.whyIChoseIt) ? [{ heading: 'Why it’s on the shelf', text: book.whyIChoseIt }] : []),
    ...(filled(book.reflection) ? [{ heading: 'What stayed with me', text: book.reflection }] : []),
  ];
}
const NoteText = ({ note }: { note: Note }) => <section><h4>{note.heading}</h4><p className={note.quote ? 'bk-quote' : undefined}>{note.text}</p></section>;

export default function Library({ onClose }: { onClose: () => void }) {
  const books = bookData as Book[];
  const section = sections.find(s => s.id === 'books');
  const title = section?.title ?? 'On my bookshelf';
  const tall = useMedia(TALL); const touch = useMedia('(pointer:coarse)');
  const dialog = useDialog<HTMLElement>();
  const [probe, { w: room }] = useSize<HTMLDivElement>();
  const [shelfArea, { h: caseHeight }] = useSize<HTMLDivElement>();
  const [sheet, { h: sheetHeight }] = useSize<HTMLElement>();
  const shelves = useMemo(() => arrange(books, room, tall || touch ? 44 : 0), [books, room, tall, touch]);
  const rows = Math.max(shelves.length, tall ? Math.floor(caseHeight / 212) : 3);
  // Beside the case there is always room for a book's notes, so the first one is already out.
  const [picked, setPicked] = useState<number | null>(() => { const first = books.findIndex(isReal); return first < 0 || window.matchMedia(TALL).matches ? null : first; });
  const [full, setFull] = useState(false);
  const [closing, setClosing] = useState(false);
  const book = picked === null ? undefined : books[picked];
  const notes = book ? notesOf(book) : [];

  const leave = useCallback(() => { setClosing(true); setTimeout(onClose, 260); }, [onClose]);
  const pick = useCallback((i: number | null) => { setPicked(i); setFull(false); }, []);
  const step = useCallback((d: number) => {
    const order = shelves.flatMap(s => s.books.map(b => b.index)); if (!order.length) return;
    const at = picked === null ? (d > 0 ? -1 : 0) : order.indexOf(picked);
    const next = order[(at + d + order.length) % order.length]!; setPicked(next);
    const spine = shelfArea.current?.querySelector<HTMLElement>(`[data-book="${next}"]`);
    if (shelfArea.current?.contains(document.activeElement)) spine?.focus({ preventScroll: true });
  }, [shelfArea, shelves, picked]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { if (tall && picked !== null) pick(null); else leave(); }
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    };
    document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key);
  }, [tall, picked, pick, step, leave]);
  // Keep the chosen book in sight, above the sheet on phones.
  useEffect(() => {
    if (picked === null || full) return;
    shelfArea.current?.querySelector(`[data-book="${picked}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [shelfArea, picked, full, sheetHeight]);

  const wood = { '--along': `url(${along})`, '--upright': `url(${upright})`, '--rows': rows, '--row': `${caseHeight / rows}px`, '--sheet': `${tall && book && !full ? sheetHeight : 0}px` } as CSSProperties;
  return <div className={`bk-shade ${closing ? 'is-closing' : ''}`} onClick={leave}>
    <section ref={dialog} tabIndex={-1} className="bk-window" style={wood} role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
      <div className="bk-case">
        <header className="bk-cornice">
          <Button variant="ghost" className="bk-back" onClick={leave}><ArrowLeft />Back to the room</Button>
          <h2>{title}</h2>
          <Button variant="ghost" size="icon" className="bk-close bk-close-case" aria-label="Close the bookcase" onClick={leave}><X /></Button>
        </header>
        <div className="bk-shelves" ref={shelfArea}>
          <div className="bk-probe" ref={probe} />
          {room > 0 && Array.from({ length: rows }, (_, r) => {
            const shelf = shelves[r]; const words = r === shelves.length; // the first empty shelf says so
            const small = room < 420;
            const spare = (shelf ? shelf.spare : room) - (words ? 230 : 0);
            return <div key={r} className="bk-row" role="group" aria-label={shelf?.category ?? undefined}>
              <div className="bk-shelf">
                {shelf?.books.map(s => <OnShelf key={s.index} book={books[s.index]!} stood={s} picked={picked === s.index} onPick={() => pick(tall && picked === s.index ? null : s.index)} />)}
                {words && <p className="bk-room-left">Room for the next ones</p>}
                <span className="bk-ornaments" aria-hidden>{ornamentsFor(spare, r, small ? 1 : 2).map(o => <ShelfOrnament key={o} kind={o} />)}</span>
              </div>
              <div className="bk-board">{shelf?.category && <span>{shelf.category}</span>}</div>
            </div>;
          })}
        </div>
      </div>
      <aside ref={sheet} className={`bk-notes ${book ? 'is-out' : ''} ${full ? 'is-full' : ''}`} inert={tall && !book} aria-live="polite">
        <Button variant="ghost" size="icon" className="bk-close" aria-label={tall ? 'Put the book back' : 'Close the bookcase'} onClick={() => (tall ? pick(null) : leave())}><X /></Button>
        {book && picked !== null ? <div className="bk-page" key={picked}>
          <div className="bk-head"><Cover book={book} index={picked} /><div><h3>{isReal(book) ? book.title : 'Still choosing'}</h3>{filled(book.author) && <p>{book.author}</p>}</div></div>
          {!isReal(book) ? <p className="bk-quiet">{STILL_CHOOSING}</p> : notes[0] ? <NoteText note={notes[0]} /> : null}
          {notes.length > 1 && <>
            <div className="bk-rest">{notes.slice(1).map(n => <NoteText key={n.heading} note={n} />)}</div>
            <Button variant="outline" className="bk-read" aria-expanded={full} onClick={() => setFull(!full)}>{full ? 'Back to the shelf' : 'Read more'}</Button>
          </>}
        </div> : !tall && <div className="bk-page"><p className="bk-quiet">{section?.description} Choose one to take it off the shelf.</p></div>}
        <footer className="bk-pager"><Button variant="outline" onClick={() => step(-1)}><ChevronLeft />Previous</Button><Button variant="outline" onClick={() => step(1)}>Next<ChevronRight /></Button></footer>
      </aside>
    </section>
  </div>;
}
