// The noticeboard itself: what gets stored, for how long, and who hears about it.
//
// Two separate stores keep private things private:
//   shared: notes/<id> and reviews/<id>, only what visitors may see
//   hidden: mail/<kind>/<id>   an email to the owner, deleted as soon as it's delivered
//           claims/<hash>      remembers a message so sending it twice posts it once
//           limits/<kind>/…    recent posts per visitor, under a scrambled address
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { inputs, RETENTION_DAYS, type Kind, type Note, type Review } from '../../src/lib/board';
import { writeMail, type Delivery, type Mail, type Send } from './mail';
import type { Storage } from './storage';

const MINUTE = 60_000, DAY = 86_400_000;
const NOTE_LIFE = RETENTION_DAYS * DAY;
const RATE = {
  notes: { max: 3, within: 10 * MINUTE, message: 'You’ve pinned a few notes already. Please wait ten minutes, then try again.' },
  reviews: { max: 2, within: 60 * MINUTE, message: 'You’ve left a couple of reviews already. Please try again in an hour.' },
  enquiries: { max: 3, within: 60 * MINUTE, message: 'You’ve sent a few enquiries already. Please try again in an hour.' },
};
const CLAIM_LIFE = { notes: NOTE_LIFE, reviews: 30 * DAY, enquiries: DAY };
/** An email that could never be delivered is given up on after this, so contact details don't pile up. */
const UNSENT_LIFE = 90 * DAY;
/** How long an unfinished submission may hold its place before another attempt takes over. */
const CLAIM_STALLED = MINUTE;
const THANKS = {
  notes: 'Your note is on the board. It stays up for seven days.',
  reviews: 'Thank you! Your review is up.',
  enquiries: 'Thank you. Your enquiry has been received, and it stays private.',
};
const SHOWN = { notes: 100, reviews: 60 };

interface Claim { id: string; at: number; done: boolean }
export interface Outcome { status: number; body: { message: string; item?: Note | Review }; after?: () => Promise<unknown> }

const postedAt = (id: string) => Number(id.slice(0, 13));
const lastPart = (key: string) => key.slice(key.lastIndexOf('/') + 1);
const newestFirst = (keys: string[]) => [...keys].sort((a, b) => (a < b ? 1 : -1));
const ITEM = /^(notes|reviews)\/\d{13}-[0-9a-f]{12}$/;

export function createBoard({ shared, hidden, send, secret, siteUrl, now = Date.now }: { shared: Storage; hidden: Storage; send: Send | null; secret: string; siteUrl: string; now?: () => number }) {
  const scramble = (value: string) => createHmac('sha256', secret).update(value).digest('hex');
  const signature = (item: string) => scramble(`remove:${item}`);

  async function overLimit(kind: Kind, visitor: string) {
    const { max, within } = RATE[kind], prefix = `limits/${kind}/${scramble(`visitor:${visitor}`).slice(0, 32)}/`;
    const mark = `${prefix}${now()}-${randomBytes(4).toString('hex')}`;
    // Marked first and counted second, so posts sent at the same moment all see each other.
    await hidden.set(mark, 1);
    const recent = (await hidden.list(prefix)).filter(key => postedAt(lastPart(key)) > now() - within);
    if (recent.length <= max) return false;
    await hidden.delete(mark);
    return true;
  }

  function publicItem(kind: Kind, id: string, input: Record<string, unknown>): Note | Review | undefined {
    const base = { id, name: input['name'] as string, message: input['message'] as string, createdAt: new Date(postedAt(id)).toISOString() };
    if (kind === 'notes') return { ...base, colour: input['colour'] as Note['colour'] };
    if (kind === 'reviews') return { ...base, rating: (input['rating'] as number | undefined) ?? null };
    return undefined;
  }

  function notification(kind: Kind, id: string, input: Record<string, unknown>, origin: string): Mail {
    const get = (name: string) => input[name] as string | undefined;
    const stars = input['rating'] ? `${'★'.repeat(input['rating'] as number)} (${input['rating']} of 5)` : undefined;
    const heading = { notes: 'A new note on your noticeboard', reviews: 'A new review on your website', enquiries: 'A new work enquiry' }[kind];
    return writeMail({
      id: `${kind}/${id}`, heading,
      subject: kind === 'enquiries' ? `Work enquiry: ${get('subject')} (${get('name')})` : `${heading}, from ${get('name')}`,
      rows: [['Name', get('name')], ['Contact email', get('email')], ['Organisation', get('organisation')], ['Subject', get('subject')], ['Rating', stars]],
      message: get('message')!, createdAt: new Date(postedAt(id)).toISOString(), siteUrl, replyTo: get('email'),
      removeUrl: kind === 'enquiries' ? undefined : `${origin}/api/owner/remove?item=${kind}/${id}&key=${signature(`${kind}/${id}`)}`,
    });
  }

  /** Sends one waiting email, and forgets it once delivered. */
  async function deliver(key: string): Promise<Delivery> {
    if (!send) return 'later';
    const mail = await hidden.get<Mail>(key);
    if (!mail) return 'sent';
    const outcome = await send(mail);
    if (outcome === 'sent') await hidden.delete(key);
    return outcome;
  }

  async function submit(kind: Kind, raw: unknown, { visitor, origin }: { visitor: string; origin: string }): Promise<Outcome> {
    const fields = typeof raw === 'object' && raw !== null ? raw as Record<string, unknown> : {};
    // A hidden field that people never see. Anything that fills it in is a bot; don't let on.
    if (fields['check']) return { status: 201, body: { message: THANKS[kind] } };
    const parsed = inputs[kind].safeParse(fields);
    if (!parsed.success) return { status: 422, body: { message: parsed.error.issues[0]?.message ?? 'Please check the form.' } };
    const input: Record<string, unknown> = parsed.data;

    const plain = (name: string) => String(input[name] ?? '').toLowerCase().replace(/\s+/g, ' ');
    const claimKey = `claims/${createHash('sha256').update(JSON.stringify([kind, plain('name'), plain('message'), ...(kind === 'enquiries' ? [plain('email'), plain('subject')] : [])])).digest('hex')}`;
    const repeat = async (claim: Claim): Promise<Outcome> => {
      const item = publicItem(kind, claim.id, input);
      if (item && claim.done && !(await shared.get(`${kind}/${claim.id}`))) return { status: 409, body: { message: 'That message has been posted before.' } };
      return { status: 200, body: { message: THANKS[kind], ...(item ? { item } : {}) } };
    };
    const held = await hidden.get<Claim>(claimKey);
    const active = held && now() - held.at < (held.done ? CLAIM_LIFE[kind] : CLAIM_STALLED);
    if (active) return repeat(held);

    if (await overLimit(kind, visitor)) return { status: 429, body: { message: RATE[kind].message } };

    const claim: Claim = { id: `${now()}-${randomBytes(6).toString('hex')}`, at: now(), done: false };
    if (held) await hidden.set(claimKey, claim);
    else if (!(await hidden.setNew(claimKey, claim))) return repeat((await hidden.get<Claim>(claimKey)) ?? claim);

    const item = publicItem(kind, claim.id, input), itemKey = `${kind}/${claim.id}`, mailKey = `mail/${itemKey}`;
    try {
      if (item) await shared.set(itemKey, item);
      await hidden.set(mailKey, notification(kind, claim.id, input, origin));
      await hidden.set(claimKey, { ...claim, done: true });
    } catch (error) {
      // Undo whatever was saved, so trying again works and nobody is told about a lost message.
      await Promise.allSettled([shared.delete(itemKey), hidden.delete(mailKey), hidden.delete(claimKey)]);
      throw error;
    }
    return { status: 201, body: { message: THANKS[kind], ...(item ? { item } : {}) }, after: () => deliver(mailKey) };
  }

  const current = (key: string) => !key.startsWith('notes/') || now() - postedAt(lastPart(key)) < NOTE_LIFE;
  async function read<T>(kind: 'notes' | 'reviews'): Promise<T[]> {
    const keys = newestFirst((await shared.list(`${kind}/`)).filter(current)).slice(0, SHOWN[kind]);
    return (await Promise.all(keys.map(key => shared.get<T>(key)))).filter(item => item !== null) as T[];
  }

  return {
    submit,
    notes: () => read<Note>('notes'),
    reviews: () => read<Review>('reviews'),
    /** One posted note or review, or null if there's no such thing. */
    find: async (item: string) => (ITEM.test(item) && current(item) ? shared.get<Note | Review>(item) : null),
    async remove(item: string) {
      if (!ITEM.test(item) || !(await shared.get(item))) return false;
      await shared.delete(item);
      await hidden.delete(`mail/${item}`);
      return true;
    },
    /** Whether a remove link was really made here, for exactly this item. */
    signed(item: string, given: string) {
      const expected = Buffer.from(signature(item)), actual = Buffer.from(given);
      return expected.length === actual.length && timingSafeEqual(expected, actual);
    },
    waiting: async () => (await Promise.all((await hidden.list('mail/')).sort().map(key => hidden.get<Mail>(key)))).filter(mail => mail !== null),
    /** Tries again with every email that hasn't been delivered yet, oldest first. */
    async sendWaiting() {
      for (const key of (await hidden.list('mail/')).sort((a, b) => postedAt(lastPart(a)) - postedAt(lastPart(b))).slice(0, 40)) {
        // The provider is down or today's allowance is used up: leave the rest for next time.
        if ((await deliver(key)) === 'later') break;
      }
    },
    /** Deletes expired notes and anything else no longer needed. */
    async tidy() {
      const [items, marks, mails, claims] = await Promise.all([shared.list('notes/'), hidden.list('limits/'), hidden.list('mail/'), hidden.list('claims/')]);
      const oldClaims: string[] = [];
      for (const key of claims) { const claim = await hidden.get<Claim>(key); if (claim && now() - claim.at > 30 * DAY) oldClaims.push(key); }
      const older = (age: number) => (key: string) => now() - postedAt(lastPart(key)) > age;
      const oldNotes = items.filter(key => !current(key));
      await Promise.all([...oldNotes.map(key => shared.delete(key)), ...[...marks.filter(older(DAY)), ...mails.filter(older(UNSENT_LIFE)), ...oldClaims].map(key => hidden.delete(key))]);
      return oldNotes.length;
    },
  };
}
export type Board = ReturnType<typeof createBoard>;
