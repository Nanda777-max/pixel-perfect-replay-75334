// The bookshelf, opened: my mahogany bookcase in 3D, one category to a shelf. Choosing a book brings it to you and
// opens it at my notes. Everything comes from src/content/books.ts; a field left empty there is simply left out.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { books as bookData } from '@/content/books';
import { sections } from '@/content/room';
import { arrange, filled, isReal, notesOf, STILL_CHOOSING, type Book } from '@/lib/bookshelf';
import { useDialog } from '@/hooks/use-dialog';
import { useMedia } from '@/hooks/use-media';
import { canDraw3D } from '@/lib/webgl';
import type { BookcaseScene, Outline } from './bookcase/scene';

const nameOf = (b: Book, i: number) => (isReal(b) ? `${b.title}${filled(b.author) ? `, by ${b.author}` : ''}` : `Book ${i + 1}, still choosing`);

/** The same books as a plain list, for a device that can't draw 3D. */
function PlainShelf({ books }: { books: Book[] }) {
  return <div className="bk-plain">{books.map((b, i) => <section key={i}><h3>{isReal(b) ? b.title : 'Still choosing'}</h3>{filled(b.author) && <p className="bk-by">{b.author}</p>}{isReal(b) ? notesOf(b).map(n => <p key={n.heading}>{n.text}</p>) : <p>{STILL_CHOOSING}</p>}</section>)}</div>;
}

export default function Library({ onClose }: { onClose: () => void }) {
  const books = bookData as Book[];
  const title = sections.find(s => s.id === 'books')?.title ?? 'On my bookshelf';
  const low = useMedia('(max-height:500px)'); // a phone on its side: the buttons move to the edge
  const compact = useMedia('(max-width:760px)') && !low;
  const dialog = useDialog<HTMLElement>();
  const stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), scene = useRef<BookcaseScene | null>(null);
  const spots = useRef<(HTMLButtonElement | null)[]>([]);
  const [flat, setFlat] = useState(() => !canDraw3D());
  const [picked, setPicked] = useState<number | null>(null);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);
  const [closing, setClosing] = useState(false);
  const order = useMemo(() => arrange(books, 2.92).flatMap(s => s.books.map(b => b.index)), [books]); // the order they stand in
  const book = picked === null ? undefined : books[picked];

  const leave = useCallback(() => { setClosing(true); setTimeout(onClose, 260); }, [onClose]);
  const pick = useCallback((i: number | null) => { setPicked(i); setPage(0); if (i !== null) setPages(scene.current?.pagesOf(i) ?? 1); }, []);
  const step = useCallback((d: number) => { if (!order.length) return; const at = picked === null ? (d > 0 ? -1 : 0) : order.indexOf(picked); pick(order[(at + d + order.length) % order.length]!); }, [order, picked, pick]);

  useEffect(() => {
    if (flat) return;
    let live = true, made: BookcaseScene | null = null; const el = stage.current!, surface = canvas.current!;
    const lay = (all: Outline[]) => all.forEach((o, i) => { const b = spots.current[i]; if (b) { b.style.transform = `translate(${(o.x - o.w / 2).toFixed(1)}px,${(o.y - o.h / 2).toFixed(1)}px)`; b.style.width = `${o.w.toFixed(0)}px`; b.style.height = `${o.h.toFixed(0)}px`; } });
    const fonts = Promise.race([Promise.all(['600 40px "Cormorant Garamond"', 'italic 500 40px "Cormorant Garamond"', '500 40px "Cormorant Garamond"', '600 20px "DM Sans"'].map(f => document.fonts?.load(f))), new Promise(r => setTimeout(r, 1200))]).catch(() => undefined);
    Promise.all([import('./bookcase/scene'), fonts]).then(([{ createBookcase }]) => {
      if (!live) return;
      made = createBookcase(el, surface, books, { compact, insets: low ? { top: 8, bottom: 8 } : compact ? { top: 62, bottom: 74 } : { top: 66, bottom: 76 }, onPick: pick, onFrame: lay }); scene.current = made;
    }).catch(() => { if (live) setFlat(true); });
    return () => { live = false; made?.dispose(); scene.current = null; delete el.dataset['ready']; };
  }, [books, compact, low, flat, pick]);
  useEffect(() => scene.current?.show(picked, page), [picked, page, compact, low]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (picked !== null) pick(null); else leave(); } if (flat) return; if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); };
    document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key);
  }, [flat, picked, pick, step, leave]);

  return <div className={`bk-shade ${closing ? 'is-closing' : ''}`} onClick={leave}>
    <section ref={dialog} tabIndex={-1} className="bk-window" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
      {flat ? <PlainShelf books={books} /> : <div className="bk-stage" ref={stage}>
        <p className="bk-wait" role="status">Lighting the shelves…</p>
        <canvas key={`${compact}${low}`} ref={canvas} aria-hidden />
        <div className="bk-spots" inert={picked !== null}>{books.map((b, i) => <button key={i} type="button" ref={e => { spots.current[i] = e; }} aria-label={nameOf(b, i)} onClick={() => pick(i)} />)}</div>
      </div>}
      <header className="bk-top"><Button variant="ghost" className="bk-back" onClick={leave}><ArrowLeft />Back to the room</Button><h2>{title}</h2><Button variant="ghost" size="icon" className="bk-close" aria-label="Close the bookcase" onClick={leave}><X /></Button></header>
      {!flat && <footer className="bk-bar">
        <button type="button" aria-label="Previous book" onClick={() => step(-1)}><ChevronLeft size={18} /><span>Previous</span></button>
        {book ? <><button type="button" className="bk-main" onClick={() => pick(null)}>Put it back</button>{pages > 1 && <button type="button" onClick={() => setPage((page + 1) % pages)}>Turn the page</button>}</> : <p>Choose a book to open it</p>}
        <button type="button" aria-label="Next book" onClick={() => step(1)}><span>Next</span><ChevronRight size={18} /></button>
      </footer>}
      {/* The page is a picture, so its words are here too. */}
      <div className="bk-read" aria-live="polite">{book && picked !== null && <><p>{nameOf(book, picked)}</p>{isReal(book) ? notesOf(book).map(n => <p key={n.heading}>{n.heading}: {n.text}</p>) : <p>{STILL_CHOOSING}</p>}</>}</div>
    </section>
  </div>;
}
