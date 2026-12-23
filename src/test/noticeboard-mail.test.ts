// @vitest-environment node
// Sending through Resend, checked against a small local server that records what it receives.
import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { resend, type Mail } from '../../netlify/board/mail';

let server: Server, url: string, status: number, received: { headers: IncomingHttpHeaders; body: Record<string, unknown> }[];
beforeEach(async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  status = 200; received = [];
  server = createServer((req, res) => { let raw = ''; req.on('data', c => { raw += c; }); req.on('end', () => { received.push({ headers: req.headers, body: JSON.parse(raw) }); res.writeHead(status, { 'content-type': 'application/json' }); res.end('{"id":"1"}'); }); });
  await new Promise<void>(done => server.listen(0, done)); url = `http://localhost:${(server.address() as AddressInfo).port}/emails`;
});
afterEach(() => new Promise(done => { server.close(done); server.closeAllConnections(); }));

const mail: Mail = { id: 'notes/1', subject: 'Hello', text: 'Hi', html: '<p>Hi</p>', replyTo: 'asha@private.example' };
const options = () => ({ apiKey: 'key-1', to: 'owner@example.com', url });

it('sends the mail with its delivery id, so the provider drops repeats', async () => {
  expect(await resend(options())!(mail)).toBe('sent');
  expect(received[0]!.headers).toMatchObject({ authorization: 'Bearer key-1', 'idempotency-key': 'notes/1' });
  expect(received[0]!.body).toEqual({ from: 'My Mindscape <onboarding@resend.dev>', to: ['owner@example.com'], subject: 'Hello', text: 'Hi', html: '<p>Hi</p>', reply_to: 'asha@private.example' });
});
it.each([[429, 'later'], [500, 'later'], [401, 'later'], [403, 'later'], [422, 'refused'], [400, 'refused'], [409, 'refused']])('reads a %s reply as "%s", without throwing', async (code, outcome) => { status = code; expect(await resend(options())!(mail)).toBe(outcome); });
it('reports an unreachable provider instead of throwing', async () => { expect(await resend({ ...options(), url: 'http://localhost:1/emails' })!(mail)).toBe('later'); });
it('is switched off until both the key and the address are set', () => {
  expect(resend({ apiKey: undefined, to: 'owner@example.com' })).toBeNull(); expect(resend({ apiKey: 'key-1', to: undefined })).toBeNull();
});
