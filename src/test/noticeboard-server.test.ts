// @vitest-environment node
// The noticeboard's server rules, run against Netlify's own local Blobs server.
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { getStore } from '@netlify/blobs';
import { BlobsServer } from '@netlify/blobs/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createBoard } from '../../netlify/board/board';
import { handleOwner, handlePublic } from '../../netlify/board/http';
import type { Delivery, Mail } from '../../netlify/board/mail';
import { netlifyStorage, type Storage } from '../../netlify/board/storage';

const DAY = 86_400_000;
const START = Date.parse('2026-12-01T02:30:00Z');
const OWNER_KEY = 'test-owner-key-that-is-long-enough-0001';
const PAGES = 'https://nanda777-max.github.io';
const HOST = 'https://board.example';

let server: BlobsServer, dir: string, port: number, run = 0;
let shared: Storage, hidden: Storage, now: number, sent: Mail[], mailWorks: boolean;
let board: ReturnType<typeof createBoard>;

beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'board-'));
  server = new BlobsServer({ directory: dir, token: 'local', logger: () => {} });
  ({ port } = await server.start());
});
afterAll(async () => { await server.stop(); await rm(dir, { recursive: true, force: true }); });

/**
 * Netlify's real storage does "save only if new" in one atomic step. The local copy checks first and
 * writes after, so posts at the same instant could all succeed. This queues them, like the real one.
 */
function atomic(storage: Storage): Storage {
  let queue: Promise<unknown> = Promise.resolve();
  return { ...storage, setNew: (key, value) => { const turn = queue.then(() => storage.setNew(key, value)); queue = turn.catch(() => {}); return turn; } };
}

beforeEach(() => {
  run++;
  const open = (name: string) => atomic(netlifyStorage(getStore({ name: `${name}-${run}`, siteID: 'site', token: 'local', edgeURL: `http://localhost:${port}`, uncachedEdgeURL: `http://localhost:${port}`, consistency: 'strong' })));
  shared = open('public'); hidden = open('private');
  now = START; sent = []; mailWorks = true;
  board = createBoard({
    shared, hidden, secret: OWNER_KEY, siteUrl: `${PAGES}/pixel-perfect-replay-75334/`, now: () => now,
    send: async (mail): Promise<Delivery> => { if (!mailWorks) return 'later'; if (mail.text.includes('REFUSE ME')) return 'refused'; sent.push(mail); return 'sent'; },
  });
});

/** Posts the way a browser does, through the same handler the Netlify Functions use. */
async function post(kind: 'notes' | 'reviews' | 'enquiries', body: unknown, { ip = '203.0.113.1', origin = PAGES as string | null, headers = {} as Record<string, string> } = {}) {
  const later: Promise<unknown>[] = [];
  const request = new Request(`${HOST}/api/${kind}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(origin ? { origin } : {}), ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  const response = await handlePublic(kind, request, { ip, waitUntil: p => { later.push(p); } }, board, [PAGES]);
  await Promise.all(later);
  return { status: response.status, headers: response.headers, body: await response.json() as Record<string, unknown> & { message?: string; item?: { id: string } } };
}
const read = async (kind: 'notes' | 'reviews') => {
  const response = await handlePublic(kind, new Request(`${HOST}/api/${kind}`), { ip: '198.51.100.7' }, board, [PAGES]);
  return (await response.json() as { items: { id: string; name: string; message: string; createdAt: string }[] }).items;
};
const note = (extra: object = {}) => ({ name: 'Asha', message: 'Hello from Kochi', colour: 'sage', ...extra });
const enquiry = (extra: object = {}) => ({ name: 'Lee', email: 'lee@company.example', subject: 'A data role', message: 'Could we talk next week?', organisation: 'Company', ...extra });

describe('posting a note', () => {
  it('shows a new note to every other visitor, with its time', async () => {
    const result = await post('notes', note());
    expect(result.status).toBe(201);
    expect(await read('notes')).toEqual([{ id: result.body.item!.id, name: 'Asha', message: 'Hello from Kochi', colour: 'sage', createdAt: '2026-12-01T02:30:00.000Z' }]);
  });
  it('lists the newest note first', async () => {
    await post('notes', note({ message: 'first' })); now += 60_000; await post('notes', note({ message: 'second' }));
    expect((await read('notes')).map(n => n.message)).toEqual(['second', 'first']);
  });
  it('never puts a contact email in anything public', async () => {
    const result = await post('notes', note({ email: 'asha@private.example' }));
    expect(JSON.stringify(result.body)).not.toContain('private.example');
    expect(JSON.stringify(await read('notes'))).not.toContain('private.example');
    for (const key of await shared.list('')) expect(JSON.stringify(await shared.get(key))).not.toContain('private.example');
  });
  it('forgets the contact email once it has been delivered', async () => {
    await post('notes', note({ email: 'asha@private.example' }));
    for (const key of await hidden.list('')) expect(JSON.stringify(await hidden.get(key))).not.toContain('private.example');
  });
});

describe('seven days', () => {
  it('shows a note until seven days have passed, then hides it', async () => {
    await post('notes', note());
    now = START + 7 * DAY - 1; expect(await read('notes')).toHaveLength(1);
    now = START + 7 * DAY; expect(await read('notes')).toHaveLength(0);
  });
  it('clears expired notes out of storage and keeps everything current', async () => {
    await post('notes', note({ message: 'old' })); await post('reviews', { name: 'Ben', message: 'A thoughtful teammate', rating: 5 });
    now += 5 * DAY; await post('notes', note({ message: 'recent' }));
    now = START + 7 * DAY + 1; await board.tidy();
    expect(await shared.list('notes/')).toHaveLength(1);
    expect((await read('notes')).map(n => n.message)).toEqual(['recent']);
    expect(await read('reviews')).toHaveLength(1);
  });
  it('clears old rate-limit marks', async () => {
    await post('notes', note()); expect(await hidden.list('limits/')).toHaveLength(1);
    now += 2 * DAY; await board.tidy(); expect(await hidden.list('limits/')).toHaveLength(0);
  });
});

describe('email notifications', () => {
  it('sends one email with the name, message, contact, time and website link', async () => {
    await post('notes', note({ email: 'asha@private.example' }));
    expect(sent).toHaveLength(1);
    expect(sent[0]!.replyTo).toBe('asha@private.example');
    for (const part of ['Asha', 'Hello from Kochi', 'asha@private.example', '1 December 2026', '1:30', `${PAGES}/pixel-perfect-replay-75334/`]) { expect(sent[0]!.text).toContain(part); expect(sent[0]!.html).toContain(part); }
  });
  it('keeps the note on the board when the email fails, and sends it later, once', async () => {
    mailWorks = false; const result = await post('notes', note());
    expect(result.status).toBe(201); expect(await read('notes')).toHaveLength(1); expect(sent).toHaveLength(0);
    await board.sendWaiting(); expect(sent).toHaveLength(0);
    mailWorks = true; await board.sendWaiting(); await board.sendWaiting();
    expect(sent).toHaveLength(1); expect(sent[0]!.text).toContain('Hello from Kochi');
  });
  it('uses the same delivery id for every attempt, so a retry cannot arrive twice', async () => {
    const ids: string[] = [];
    board = createBoard({ shared, hidden, secret: OWNER_KEY, siteUrl: PAGES, now: () => now, send: async mail => { ids.push(mail.id); return 'later'; } });
    await post('notes', note()); now += 3_600_000; await board.sendWaiting();
    expect(ids).toHaveLength(2); expect(new Set(ids).size).toBe(1);
  });
  it('does not let one refused email hold up the ones after it', async () => {
    await post('notes', note({ message: 'REFUSE ME' })); mailWorks = false; now += 1000; await post('notes', note({ message: 'fine' }));
    mailWorks = true; await board.sendWaiting(); expect(sent.map(mail => mail.text.includes('fine'))).toEqual([true]);
  });
  it('stops trying for now when the provider is down', async () => {
    mailWorks = false; for (const message of ['a', 'b', 'c']) await post('notes', note({ message }));
    let tries = 0; board = createBoard({ shared, hidden, secret: OWNER_KEY, siteUrl: PAGES, now: () => now, send: async () => { tries++; return 'later'; } });
    await board.sendWaiting(); expect(tries).toBe(1);
  });
  it('does not keep undelivered private details for ever', async () => {
    mailWorks = false; await post('enquiries', enquiry());
    now = START + 89 * DAY; await board.tidy(); expect(await hidden.list('mail/')).toHaveLength(1);
    now = START + 91 * DAY; await board.tidy(); expect(await hidden.list('mail/')).toHaveLength(0);
  });
  it('keeps notes working before email has been set up', async () => {
    board = createBoard({ shared, hidden, secret: OWNER_KEY, siteUrl: PAGES, now: () => now, send: null });
    expect((await post('notes', note())).status).toBe(201);
    expect(await hidden.list('mail/')).toHaveLength(1);
  });
  it('shows visitors’ code as plain text', async () => {
    await post('enquiries', enquiry({ message: '<img src=x onerror=alert(1)>', name: 'A <b>B</b>' }));
    expect(sent[0]!.html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(sent[0]!.html).not.toMatch(/<img|<b>B/);
  });
  it('keeps the subject on one line', async () => {
    await post('enquiries', enquiry({ subject: 'Hi\r\nBcc: someone@else.example' }));
    expect(sent[0]!.subject).not.toMatch(/[\r\n]/);
  });
});

describe('repeats and spam', () => {
  it('treats the same note sent twice as one note and one email', async () => {
    const first = await post('notes', note()); now += 5_000; const second = await post('notes', note({ message: '  hello from  KOCHI ' }));
    expect(second.status).toBe(200); expect(second.body.item!.id).toBe(first.body.item!.id);
    expect(await read('notes')).toHaveLength(1); expect(sent).toHaveLength(1);
  });
  it.each(Array.from({ length: 15 }, (_, i) => i + 1))('survives a double click (try %i)', async () => {
    const results = await Promise.all([post('notes', note()), post('notes', note()), post('notes', note())]);
    expect(results.every(r => r.status < 300)).toBe(true);
    expect(await read('notes')).toHaveLength(1); expect(sent).toHaveLength(1);
  });
  it('allows three notes in ten minutes from one visitor, without affecting others', async () => {
    for (const message of ['one', 'two', 'three']) expect((await post('notes', note({ message }))).status).toBe(201);
    const fourth = await post('notes', note({ message: 'four' }));
    expect(fourth.status).toBe(429); expect(fourth.body.message).toMatch(/ten minutes/);
    expect((await post('notes', note({ message: 'four' }), { ip: '203.0.113.2' })).status).toBe(201);
    now += 10 * 60_000 + 1; expect((await post('notes', note({ message: 'five' }))).status).toBe(201);
  });
  it('does not keep anyone’s address', async () => {
    await post('notes', note());
    for (const store of [shared, hidden]) for (const key of await store.list('')) expect(key + JSON.stringify(await store.get(key))).not.toContain('203.0.113.1');
  });
  it('quietly drops a submission that fills in the hidden field', async () => {
    const result = await post('notes', note({ check: 'https://spam.example' }));
    expect(result.status).toBe(201); expect(await read('notes')).toHaveLength(0); expect(sent).toHaveLength(0);
  });
  it.each([
    ['an empty message', { message: '   ' }], ['an empty name', { name: '' }], ['only invisible characters', { message: '\u200b\u200d\u2060' }],
    ['a message over 280 characters', { message: 'a'.repeat(281) }], ['a long name', { name: 'a'.repeat(41) }], ['HTML', { message: 'hi <script>alert(1)</script>' }],
    ['HTML in the name', { name: '<b>Asha</b>' }], ['a web link', { message: 'see https://spam.example' }], ['a broken email', { email: 'not-an-email' }],
    ['an unknown paper colour', { colour: 'red;}' }], ['a missing message', { message: undefined }], ['a message that is not text', { message: { a: 1 } }],
  ])('refuses %s', async (_, change) => {
    const result = await post('notes', note(change));
    expect(result.status).toBe(422); expect(result.body.message).toBeTruthy(); expect(await read('notes')).toHaveLength(0);
  });
  it('accepts hearts, emoji and Malayalam as typed', async () => {
    const message = 'I <3 this 👨‍👩‍👧 നന്ദി, എന്റെ ന്‍';
    await post('notes', note({ message })); expect((await read('notes'))[0]!.message).toBe(message.normalize('NFC'));
  });
  it('strips text-direction tricks', async () => {
    await post('notes', note({ name: 'As\u202eha' })); expect((await read('notes'))[0]!.name).toBe('Asha');
  });
});

describe('reviews', () => {
  it('shows reviews publicly, with an optional rating, for longer than a week', async () => {
    await post('reviews', { name: 'Ben', message: 'A thoughtful teammate', rating: 5, email: 'ben@private.example' }); now += 1000;
    await post('reviews', { name: 'Mei', message: 'Great to work with' });
    now += 60 * DAY; const reviews = await read('reviews');
    expect(reviews).toMatchObject([{ name: 'Mei', rating: null }, { name: 'Ben', rating: 5 }]);
    expect(JSON.stringify(reviews)).not.toContain('private.example'); expect(sent).toHaveLength(2);
  });
  it.each([0, 6, 2.5, '5; drop'])('refuses a rating of %s', async rating => {
    expect((await post('reviews', { name: 'Ben', message: 'Hi', rating })).status).toBe(422);
  });
});

describe('work enquiries', () => {
  it('emails every field to the owner and shows nothing publicly', async () => {
    const result = await post('enquiries', enquiry());
    expect(result.status).toBe(201); expect(result.body.item).toBeUndefined();
    for (const part of ['Lee', 'lee@company.example', 'A data role', 'Could we talk next week?', 'Company']) expect(sent[0]!.text).toContain(part);
    expect(await shared.list('')).toEqual([]); expect(await read('notes')).toEqual([]); expect(await read('reviews')).toEqual([]);
  });
  it('cannot be read back by visitors', async () => {
    mailWorks = false; await post('enquiries', enquiry());
    const response = await handlePublic('enquiries', new Request(`${HOST}/api/enquiries`), { ip: '198.51.100.7' }, board, [PAGES]);
    expect(response.status).toBe(405); expect(await response.text()).not.toContain('Lee');
  });
  it('keeps an enquiry safe until its email gets through', async () => {
    mailWorks = false; await post('enquiries', enquiry()); now += 20 * DAY; await board.tidy();
    mailWorks = true; await board.sendWaiting(); expect(sent[0]!.text).toContain('Could we talk next week?');
  });
  it('needs an email address to reply to, and may contain links', async () => {
    expect((await post('enquiries', enquiry({ email: '' }))).status).toBe(422);
    expect((await post('enquiries', enquiry({ message: 'The role: https://company.example/jobs/1' }))).status).toBe(201);
  });
});

describe('only the owner can remove things', () => {
  const owner = (method: string, item: string, key?: string, ownerKey: string | undefined = OWNER_KEY) =>
    handleOwner(new Request(`${HOST}/api/owner/items?item=${encodeURIComponent(item)}`, { method, headers: key ? { authorization: `Bearer ${key}` } : {} }), board, ownerKey);

  it.each(['PUT', 'PATCH', 'DELETE'])('refuses %s from visitors', async method => {
    const { body } = await post('notes', note());
    const response = await handlePublic('notes', new Request(`${HOST}/api/notes?id=${body.item!.id}`, { method, headers: { origin: PAGES } }), { ip: '203.0.113.1' }, board, [PAGES]);
    expect(response.status).toBe(405); expect(await read('notes')).toHaveLength(1);
  });
  it('refuses a missing or wrong key', async () => {
    const { body } = await post('notes', note()); const item = `notes/${body.item!.id}`;
    expect((await owner('DELETE', item)).status).toBe(401); expect((await owner('DELETE', item, 'x'.repeat(OWNER_KEY.length))).status).toBe(401);
    expect((await owner('GET', '')).status).toBe(401); expect(await read('notes')).toHaveLength(1);
  });
  it('stays locked when no key, or a weak one, has been set', async () => {
    const { body } = await post('notes', note()); const item = `notes/${body.item!.id}`;
    expect((await handleOwner(new Request(`${HOST}/api/owner/items?item=${item}`, { method: 'DELETE', headers: { authorization: 'Bearer ' } }), board, undefined)).status).toBe(503);
    expect((await owner('DELETE', item, 'short', 'short')).status).toBe(503); expect(await read('notes')).toHaveLength(1);
  });
  it('removes a note or review with the right key, and it cannot simply be reposted', async () => {
    const a = await post('notes', note()), b = await post('reviews', { name: 'Ben', message: 'Hi' });
    expect((await owner('DELETE', `notes/${a.body.item!.id}`, OWNER_KEY)).status).toBe(200);
    expect((await owner('DELETE', `reviews/${b.body.item!.id}`, OWNER_KEY)).status).toBe(200);
    expect(await read('notes')).toHaveLength(0); expect(await read('reviews')).toHaveLength(0);
    expect((await post('notes', note())).status).toBe(409); expect(await read('notes')).toHaveLength(0);
  });
  it('only ever touches notes and reviews', async () => {
    mailWorks = false; await post('enquiries', enquiry()); const [key] = await hidden.list('mail/');
    for (const item of [key!, 'notes/../x', 'claims/abc', 'notes/', '']) expect((await owner('DELETE', item, OWNER_KEY)).status).toBe(404);
    expect(await hidden.list('mail/')).toHaveLength(1);
  });
  it('lets the owner see what is posted and which emails are still waiting', async () => {
    mailWorks = false; await post('notes', note()); await post('enquiries', enquiry());
    const listing = await (await owner('GET', '', OWNER_KEY)).json() as { notes: unknown[]; waiting: { text: string }[] };
    expect(listing.notes).toHaveLength(1); expect(listing.waiting).toHaveLength(2); expect(JSON.stringify(listing.waiting)).toContain('A data role');
  });
});

describe('the remove link in the owner’s email', () => {
  const link = () => sent.at(-1)!.text.match(/https:\/\/\S+\/api\/owner\/remove\?\S+/)![0];
  const visit = (url: string, method = 'GET') => handleOwner(new Request(url, { method, headers: method === 'POST' ? { origin: HOST } : {} }), board, OWNER_KEY);

  it('asks first, then removes that one note', async () => {
    await post('notes', note({ message: 'keep me' })); now += 1000; await post('notes', note({ message: 'remove me' }));
    const page = await visit(link()); const html = await page.text();
    expect(page.status).toBe(200); expect(html).toContain('remove me'); expect(await read('notes')).toHaveLength(2);
    expect((await visit(link(), 'POST')).status).toBe(200);
    expect((await read('notes')).map(n => n.message)).toEqual(['keep me']);
    expect((await visit(link())).status).toBe(404);
  });
  it('does not work once altered, or for another note', async () => {
    const other = await post('notes', note({ message: 'other' })); now += 1000; const mine = await post('notes', note({ message: 'mine' }));
    const swapped = link().replace(mine.body.item!.id, other.body.item!.id); expect(swapped).not.toBe(link());
    expect((await visit(swapped, 'POST')).status).toBe(403); expect((await visit(link().slice(0, -2) + '00', 'POST')).status).toBe(403);
    expect(await read('notes')).toHaveLength(2);
  });
  it('is never handed to visitors', async () => {
    const { body } = await post('notes', note()); const signature = new URL(link()).searchParams.get('key')!;
    expect(signature.length).toBeGreaterThan(40); expect(JSON.stringify(body) + JSON.stringify(await read('notes'))).not.toContain(signature);
  });
  it('is left out for work enquiries', async () => {
    await post('enquiries', enquiry()); expect(sent[0]!.text).not.toContain('/api/owner/');
  });
});

describe('the web address', () => {
  it('lets the GitHub Pages copy post, and refuses other websites', async () => {
    const ok = await post('notes', note()); expect(ok.headers.get('access-control-allow-origin')).toBe(PAGES);
    expect((await post('notes', note({ message: 'x' }), { origin: 'https://evil.example' })).status).toBe(403);
    expect((await post('notes', note({ message: 'same site' }), { origin: HOST })).status).toBe(201);
    expect(await read('notes')).toHaveLength(2);
  });
  it('answers the browser’s permission check', async () => {
    const response = await handlePublic('notes', new Request(`${HOST}/api/notes`, { method: 'OPTIONS', headers: { origin: PAGES } }), { ip: '1' }, board, [PAGES]);
    expect(response.status).toBe(204); expect(response.headers.get('access-control-allow-methods')).toBe('GET, POST');
  });
  it('refuses oversized, broken and non-JSON bodies', async () => {
    expect((await post('notes', note({ message: 'a'.repeat(20_000) }))).status).toBe(413);
    expect((await post('notes', '{"name":')).status).toBe(400);
    expect((await post('notes', 'name=A', { headers: { 'content-type': 'text/plain' } })).status).toBe(415);
    expect((await post('notes', 'null')).status).toBe(422);
  });
  it('never lets a browser or CDN keep an old copy of the board', async () => {
    const response = await handlePublic('notes', new Request(`${HOST}/api/notes`), { ip: '1' }, board, [PAGES]);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });
  it('says so when storage is down, and the visitor can simply try again', async () => {
    const good = shared.set; shared.set = async () => { throw new Error('storage offline: secret detail'); };
    const failed = await post('notes', note()); expect(failed.status).toBe(500); expect(JSON.stringify(failed.body)).not.toContain('secret detail');
    shared.set = good; expect(sent).toHaveLength(0);
    expect((await post('notes', note())).status).toBe(201); expect(await read('notes')).toHaveLength(1); expect(sent).toHaveLength(1);
  });
});
