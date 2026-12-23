// "Say something back": the ways to leave a note, a review or a work enquiry, on the home page
// under "My world, in words", with the newest reviews beside them.
import { ArrowUpRight, Briefcase, MessageSquare, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { boardIsOpen, useBoard } from '@/lib/board-client';
import type { Section } from '@/content/room';
import { ReviewCard } from './BoardPapers';
import type { BoardTab } from './Noticeboard';

const WAYS: { id: BoardTab; icon: typeof Star; title: string; text: string }[] = [
  { id: 'guestbook', icon: MessageSquare, title: 'Post a Note', text: 'Pin a quick hello to my noticeboard. It stays up for seven days.' },
  { id: 'reviews', icon: Star, title: 'Leave a Review', text: 'Worked, studied or built something with me? Tell others how it was.' },
  { id: 'work', icon: Briefcase, title: 'Contact Me for Work', text: 'Roles, projects and ideas. This comes straight to me and stays private.' },
];

export default function Visitors({ onSelect }: { onSelect: (id: Section) => void }) {
  return boardIsOpen() ? <OpenBoard onSelect={onSelect} /> : null;
}

function OpenBoard({ onSelect }: { onSelect: (id: Section) => void }) {
  const { items } = useBoard('reviews');
  return <section className="visitors" aria-labelledby="visitors-title">
    <h2 id="visitors-title">Say something back.</h2>
    <div className="visitors-ways">{WAYS.map(({ id, icon: Icon, title, text }) => <button key={id} type="button" onClick={() => onSelect(id)}><Icon aria-hidden strokeWidth={1.3} /><strong>{title}<ArrowUpRight aria-hidden /></strong><span>{text}</span></button>)}</div>
    {items.length > 0 && <div className="visitors-reviews"><div className="nb-cork"><h3>Kind words</h3><div className="nb-wall nb-wall-reviews">{items.slice(0, 3).map(review => <ReviewCard key={review.id} review={review} />)}</div>{items.length > 3 && <Button variant="outline" onClick={() => onSelect('reviews')}>Read all the reviews</Button>}</div></div>}
  </section>;
}
