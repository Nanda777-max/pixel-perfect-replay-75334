// The papers pinned to the noticeboard. Messages are always shown as plain text.
import type { CSSProperties } from 'react';
import { Star } from 'lucide-react';
import { formatWhen, type Note, type Review } from '@/lib/board';

const PINS = ['#b23a2e', '#c79a3a', '#2f6b5b', '#345a86'];

/** Each paper hangs slightly differently, and always the same way for the same message. */
export function hang(id: string): CSSProperties {
  let n = 7; for (const c of id) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return { '--turn': `${((n % 41) - 20) / 11}deg`, '--pin': PINS[(n >>> 6) % PINS.length], '--pin-x': `${42 + ((n >>> 9) % 17)}%` } as CSSProperties;
}

function Rating({ value }: { value: number }) {
  return <span className="nb-stars" role="img" aria-label={`${value} out of 5 stars`}>{[1, 2, 3, 4, 5].map(n => <Star key={n} aria-hidden data-on={n <= value} />)}</span>;
}
const Signed = ({ by, at }: { by: string; at: string }) => <footer><strong>{by}</strong><time dateTime={at}>{formatWhen(at)}</time></footer>;

export const NoteCard = ({ note, fresh }: { note: Note; fresh: boolean }) => <article className="nb-paper nb-note" data-fresh={fresh || undefined} style={{ ...hang(note.id), '--paper-tone': `var(--note-${note.colour})` } as CSSProperties}>
  <p>{note.message}</p><Signed by={note.name} at={note.createdAt} />
</article>;
export const ReviewCard = ({ review, fresh = false }: { review: Review; fresh?: boolean }) => <article className="nb-paper nb-review" data-fresh={fresh || undefined} style={hang(review.id)}>
  {review.rating !== null && <Rating value={review.rating} />}<p>{review.message}</p><Signed by={review.name} at={review.createdAt} />
</article>;
