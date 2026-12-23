// The three forms on the noticeboard: a note, a review and a work enquiry.
import { useId, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { Lock, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { inputs, LIMITS, PAPERS, type Kind, type Paper } from '@/lib/board';
import { sendToBoard, type Sent } from '@/lib/board-client';

type Errors = Record<string, string>;
const PAPER_NAMES: Record<Paper, string> = { butter: 'Butter yellow', sage: 'Sage green', rose: 'Rose pink', sky: 'Sky blue' };
const COPY = {
  notes: { message: 'Your message', placeholder: 'A thought, a question, or just hello…', max: LIMITS.note, rows: 4, submit: 'Pin it to the board', busy: 'Pinning…' },
  reviews: { message: 'Your review', placeholder: 'How do we know each other, and what was it like?', max: LIMITS.review, rows: 6, submit: 'Post my review', busy: 'Posting…' },
  enquiries: { message: 'Your message', placeholder: 'The role or project, and how I could help.', max: LIMITS.enquiry, rows: 7, submit: 'Send enquiry', busy: 'Sending…' },
};

function Field({ label, optional, hint, error, children }: { label: string; optional?: boolean; hint?: ReactNode; error?: string | undefined; children: (ids: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: true }) => ReactNode }) {
  const id = useId(), notes = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');
  return <div className="nb-field">
    <label htmlFor={id}>{label}{optional && <span> (optional)</span>}</label>
    {children({ id, ...(notes ? { 'aria-describedby': notes } : {}), ...(error ? { 'aria-invalid': true as const } : {}) })}
    {hint && <small id={`${id}-hint`}>{hint}</small>}
    {error && <small id={`${id}-error`} className="nb-error">{error}</small>}
  </div>;
}

function Stars({ value, onChange }: { value: number | null; onChange: (value: number | null) => void }) {
  return <fieldset className="nb-rating"><legend>Your rating<span> (optional)</span></legend>
    <div>{[1, 2, 3, 4, 5].map(n => <label key={n} data-on={value !== null && n <= value}><input type="radio" name="rating" aria-label={n === 1 ? '1 star' : `${n} stars`} checked={value === n} onChange={() => onChange(n)} /><Star aria-hidden /></label>)}
      {value !== null && <button type="button" onClick={() => onChange(null)}>Clear</button>}</div>
  </fieldset>;
}

export default function BoardForm({ kind, onSent, onCancel }: { kind: Kind; onSent: (sent: Sent) => void; onCancel?: () => void }) {
  const copy = COPY[kind];
  const form = useRef<HTMLFormElement>(null);
  const [colour, setColour] = useState<Paper>('butter');
  const [rating, setRating] = useState<number | null>(null);
  const [length, setLength] = useState(0);
  const [errors, setErrors] = useState<Errors>({});
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const values: Record<string, unknown> = Object.fromEntries([...new FormData(form.current!)].filter(([name]) => name !== 'rating' && name !== 'colour'));
    if (kind === 'notes') values['colour'] = colour;
    if (kind === 'reviews' && rating !== null) values['rating'] = rating;
    const checked = inputs[kind].safeParse(values);
    const found: Errors = {};
    if (!checked.success) for (const issue of checked.error.issues) found[String(issue.path[0])] ??= issue.message;
    setErrors(found); setProblem('');
    const first = [...form.current!.elements].find(field => 'name' in field && found[String(field.name)]);
    if (first) { (first as HTMLElement).focus(); return; }
    setBusy(true);
    const sent = await sendToBoard(kind, values);
    setBusy(false);
    if (sent.ok) onSent(sent); else setProblem(sent.message);
  }

  const message = <Field label={copy.message} error={errors['message']} hint={length > copy.max * .75 ? `${Math.max(0, copy.max - length)} characters left` : undefined}>
    {ids => <textarea {...ids} name="message" rows={copy.rows} maxLength={copy.max} placeholder={copy.placeholder} onChange={e => setLength(e.target.value.length)} />}
  </Field>;
  /** A complaint goes away as soon as its box is being fixed. */
  const fixing = (event: FormEvent) => { const { name } = event.target as HTMLInputElement; if (errors[name]) setErrors(({ [name]: _, ...rest }) => rest); };

  return <form ref={form} className={`nb-form nb-form-${kind}`} style={kind === 'notes' ? { '--paper-tone': `var(--note-${colour})` } as CSSProperties : undefined} onSubmit={submit} onChange={fixing} noValidate>
    {kind !== 'enquiries' && message}
    <div className="nb-form-pair">
      <Field label="Your name" error={errors['name']} hint={kind === 'enquiries' ? undefined : 'Or whatever you’d like to be called.'}>{ids => <input {...ids} name="name" maxLength={LIMITS.name} autoComplete="name" />}</Field>
      <Field label="Email" optional={kind !== 'enquiries'} error={errors['email']} hint={kind === 'enquiries' ? 'So I can write back.' : <><Lock aria-hidden /> Only I see this. It’s never shown here.</>}>{ids => <input {...ids} name="email" type="email" inputMode="email" maxLength={LIMITS.email} autoComplete="email" />}</Field>
    </div>
    {kind === 'enquiries' && <div className="nb-form-pair">
      <Field label="Subject" error={errors['subject']}>{ids => <input {...ids} name="subject" maxLength={LIMITS.subject} autoComplete="off" />}</Field>
      <Field label="Organisation" optional error={errors['organisation']}>{ids => <input {...ids} name="organisation" maxLength={LIMITS.organisation} autoComplete="organization" />}</Field>
    </div>}
    {kind === 'enquiries' && message}
    {kind === 'reviews' && <Stars value={rating} onChange={setRating} />}
    {kind === 'notes' && <fieldset className="nb-papers"><legend>Paper</legend><div>{PAPERS.map(paper => <label key={paper} style={{ '--paper-tone': `var(--note-${paper})` } as CSSProperties} title={PAPER_NAMES[paper]}><input type="radio" name="colour" aria-label={PAPER_NAMES[paper]} checked={colour === paper} onChange={() => setColour(paper)} /></label>)}</div></fieldset>}
    {/* Hidden from people; programs that fill in every box give themselves away. */}
    <div className="nb-check" aria-hidden="true"><label>Leave this empty<input name="check" tabIndex={-1} autoComplete="off" /></label></div>
    {problem && <p role="alert" className="nb-problem">{problem}</p>}
    <div className="nb-form-actions"><Button type="submit" disabled={busy}>{busy ? copy.busy : copy.submit}</Button>{onCancel && <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>}</div>
  </form>;
}
