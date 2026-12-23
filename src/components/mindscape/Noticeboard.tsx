// The corkboard, up close: a school noticeboard with visitors' notes, reviews and a way to get in
// touch about work. Everything posted is stored by the noticeboard service (netlify/).
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowLeft, Lock, PenLine, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Note, Review } from '@/lib/board';
import { boardIsOpen, useBoard, type Sent } from '@/lib/board-client';
import BoardForm from './BoardForm';
import { hang, NoteCard, ReviewCard } from './BoardPapers';
import { SocialLinks } from './SocialLinks';

export type BoardTab = 'guestbook' | 'reviews' | 'work';
const TABS: { id: BoardTab; label: string }[] = [{ id: 'guestbook', label: 'Notes' }, { id: 'reviews', label: 'Reviews' }, { id: 'work', label: 'Work with me' }];
const Slip = ({ children }: { children: ReactNode }) => <div className="nb-paper nb-slip" style={hang('slip')}>{children}</div>;

function Wall({ kind, sent, onWrite }: { kind: 'notes' | 'reviews'; sent: Sent | null; onWrite: () => void }) {
  const { status, items, reload } = useBoard(kind);
  const words = kind === 'notes'
    ? { strip: 'Notes from visitors. Each one stays up for seven days.', write: 'Post a Note', empty: 'Nothing pinned here this week.', first: 'Yours could be the first.' }
    : { strip: 'What it’s like to work, study or build something with me.', write: 'Leave a Review', empty: 'No reviews yet.', first: 'If we’ve worked or studied together, I’d love to hear how it was.' };
  return <>
    <div className="nb-intro"><p>{words.strip}</p><Button onClick={onWrite}><PenLine aria-hidden />{words.write}</Button></div>
    {sent && <p role="status" className="nb-sent">{sent.message}</p>}
    {items.length > 0
      ? <div className={`nb-wall nb-wall-${kind}`}>{kind === 'notes' ? (items as Note[]).map(note => <NoteCard key={note.id} note={note} fresh={note.id === sent?.id} />) : (items as Review[]).map(review => <ReviewCard key={review.id} review={review} fresh={review.id === sent?.id} />)}</div>
      : status === 'failed' ? <Slip><h3>The board didn’t load.</h3><p>It may just be the connection.</p><Button variant="outline" onClick={reload}>Try again</Button></Slip>
      : status === 'ready' ? <Slip><h3>{words.empty}</h3><p>{words.first}</p></Slip>
      : <div className="nb-wall nb-waiting" aria-label="Loading" role="img">{[0, 1, 2].map(n => <div key={n} className="nb-paper" style={hang(`wait-${n}`)} />)}</div>}
  </>;
}

export default function Noticeboard({ start, onClose }: { start: BoardTab; onClose: () => void }) {
  const [tab, setTab] = useState(start);
  const [writing, setWriting] = useState(false);
  const [sent, setSent] = useState<Sent | null>(null);
  const body = useRef<HTMLDivElement>(null);
  const open = boardIsOpen();
  const go = (next: BoardTab) => { setTab(next); setWriting(false); setSent(null); };
  const done = (result: Sent) => { setSent(result); setWriting(false); };
  useEffect(() => { body.current?.scrollTo?.({ top: 0 }); }, [tab, writing]);
  // Start writing straight away, except on phones, where the keyboard would cover the form.
  useEffect(() => { if (writing && !window.matchMedia('(pointer: coarse)').matches) body.current?.querySelector('textarea')?.focus(); }, [writing]);

  return <Dialog.Root open onOpenChange={next => { if (!next) onClose(); }}><Dialog.Portal><Dialog.Overlay className="nb-shade" />
    <Dialog.Content className="nb-window" aria-describedby={undefined} onOpenAutoFocus={e => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }} onEscapeKeyDown={e => { if (writing) { e.preventDefault(); setWriting(false); } }}>
      <header className="nb-rail"><Button variant="ghost" onClick={onClose}><ArrowLeft aria-hidden /><span>Back to the room</span></Button><Button variant="ghost" size="icon" aria-label="Close the noticeboard" onClick={onClose}><X aria-hidden /></Button></header>
      <div className="nb-cork" ref={body}>
        <Dialog.Title className="nb-letters" aria-label="Noticeboard">{[...'NOTICEBOARD'].map((letter, i) => <span key={i} aria-hidden style={{ '--turn': `${[-4, 3, -2, 4, -3, 2, -4, 3, -1, 4, -3][i]}deg`, '--paper-tone': `var(--note-${['butter', 'sky', 'rose', 'sage'][i % 4]})` } as CSSProperties}>{letter}</span>)}</Dialog.Title>
        <nav className="nb-tabs" aria-label="Noticeboard sections">{TABS.map(({ id, label }) => <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}>{label}</button>)}</nav>
        {!open ? <Slip><h3>The noticeboard isn’t open yet.</h3><p>I’m still setting it up. Until then, you can find me here.</p><SocialLinks variant="list" /></Slip>
          : tab === 'work' ? <section className="nb-paper nb-sheet" style={hang('work')}>
              <h3>Contact me for work</h3>
              {sent ? <><p role="status" className="nb-sheet-lead">{sent.message}</p><Button variant="outline" onClick={() => setSent(null)}>Send another</Button></>
                : <><p className="nb-sheet-lead">Roles, projects and ideas are all welcome.</p><p className="nb-private"><Lock aria-hidden /> This comes straight to me. It never appears on the board.</p><BoardForm kind="enquiries" onSent={done} /></>}
            </section>
          : writing ? <section className="nb-writing"><BoardForm key={tab} kind={tab === 'reviews' ? 'reviews' : 'notes'} onSent={done} onCancel={() => setWriting(false)} /></section>
          : <Wall key={tab} kind={tab === 'reviews' ? 'reviews' : 'notes'} sent={sent} onWrite={() => { setSent(null); setWriting(true); }} />}
      </div>
    </Dialog.Content>
  </Dialog.Portal></Dialog.Root>;
}
