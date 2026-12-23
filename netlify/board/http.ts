// Turns web requests into noticeboard actions. Visitors can only read and post; removing
// anything needs the owner's key, or the signed link from one of the owner's emails.
import { createHash, timingSafeEqual } from 'node:crypto';
import type { Kind } from '../../src/lib/board';
import type { Board } from './board';
import { escapeHtml } from './mail';

const MAX_BODY = 16_000;
export const MIN_KEY = 24;
export interface Visit { ip: string; waitUntil?: (work: Promise<unknown>) => void }

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers } });
const broken = (error: unknown) => console.error('Noticeboard problem:', error instanceof Error ? error.message : error);

export async function handlePublic(kind: Kind, request: Request, visit: Visit, board: Board, allowedOrigins: string[]): Promise<Response> {
  const here = new URL(request.url).origin, origin = request.headers.get('origin');
  const methods = kind === 'enquiries' ? 'POST' : 'GET, POST';
  const known = !origin || origin === here || allowedOrigins.includes(origin);
  const cors: Record<string, string> = { vary: 'Origin', ...(origin && known ? { 'access-control-allow-origin': origin } : {}) };
  try {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'access-control-allow-methods': methods, 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' } });
    if (request.method === 'GET' && kind !== 'enquiries') return json(200, { items: await board[kind]() }, cors);
    if (request.method !== 'POST') return json(405, { message: 'That isn’t possible here.' }, { ...cors, allow: methods });
    if (!known) return json(403, { message: 'Please post from the website itself.' }, cors);
    if (!request.headers.get('content-type')?.startsWith('application/json')) return json(415, { message: 'Please use the form on the website.' }, cors);
    const raw = await request.text();
    if (raw.length > MAX_BODY) return json(413, { message: 'That message is too long.' }, cors);
    let body: unknown;
    try { body = JSON.parse(raw); } catch { return json(400, { message: 'Please use the form on the website.' }, cors); }
    const { status, body: reply, after } = await board.submit(kind, body, { visitor: visit.ip, origin: here });
    if (after) { const work = after().catch(broken); if (visit.waitUntil) visit.waitUntil(work); else await work; }
    return json(status, reply, cors);
  } catch (error) {
    broken(error);
    return json(500, { message: 'Something went wrong on our side, so nothing was saved. Please try again in a moment.' }, cors);
  }
}

const page = (status: number, title: string, body: string) => new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>${title}</title>
<style>body{font:16px/1.6 system-ui,sans-serif;background:#f8f3e7;color:#2f3a2c;margin:0;display:grid;place-items:center;min-height:100vh}main{max-width:420px;padding:24px}blockquote{margin:16px 0;padding:14px 16px;background:#fbeebc;border-radius:6px;white-space:pre-wrap;overflow-wrap:anywhere}button{font:inherit;padding:10px 18px;border:0;border-radius:6px;background:#8c2f22;color:#fff;cursor:pointer}</style>
<main><h1>${title}</h1>${body}</main></html>`, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'" } });

const digest = (value: string) => createHash('sha256').update(value).digest();
const isOwner = (request: Request, ownerKey: string) => {
  const given = request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  return given !== undefined && timingSafeEqual(digest(given), digest(ownerKey));
};

export async function handleOwner(request: Request, board: Board, ownerKey: string | undefined): Promise<Response> {
  if (!ownerKey || ownerKey.length < MIN_KEY) return json(503, { message: 'The owner key has not been set up.' });
  const url = new URL(request.url), item = url.searchParams.get('item') ?? '';
  try {
    if (url.pathname.endsWith('/remove')) {
      if (!board.signed(item, url.searchParams.get('key') ?? '')) return page(403, 'This link isn’t valid', '<p>Nothing was removed.</p>');
      const found = await board.find(item);
      if (!found) return page(404, 'Already gone', '<p>This message is no longer on your website.</p>');
      // Mail programs open links by themselves, so opening the link never removes anything.
      if (request.method === 'GET') return page(200, 'Remove this message?', `<blockquote>${escapeHtml(found.message)}\n\n${escapeHtml(found.name)}</blockquote><p>This can’t be undone.</p><form method="post"><button>Remove it</button></form>`);
      if (request.method !== 'POST') return page(405, 'That isn’t possible here', '');
      await board.remove(item);
      return page(200, 'Removed', '<p>The message is no longer on your website.</p>');
    }
    if (!isOwner(request, ownerKey)) return json(401, { message: 'That key isn’t right.' });
    if (request.method === 'GET') { const [notes, reviews, waiting] = await Promise.all([board.notes(), board.reviews(), board.waiting()]); return json(200, { notes, reviews, waiting }); }
    if (request.method !== 'DELETE') return json(405, { message: 'That isn’t possible here.' }, { allow: 'GET, DELETE' });
    return (await board.remove(item)) ? json(200, { message: 'Removed.' }) : json(404, { message: 'There’s no note or review with that id.' });
  } catch (error) {
    broken(error);
    return json(500, { message: 'Something went wrong. Please try again.' });
  }
}
