// Connects the noticeboard to Netlify's storage and to the settings kept in Netlify's
// environment variables (see BUILD_STATUS.md). No secret is ever written in this repository.
import { getStore } from '@netlify/blobs';
import { site } from '../../src/content/site';
import { createBoard } from './board';
import { MIN_KEY } from './http';
import { resend } from './mail';
import { netlifyStorage } from './storage';

/** The parts of Netlify's function context used here. */
export interface Context { ip: string; deploy: { context: string }; site: { id?: string }; waitUntil: (work: Promise<unknown>) => void }

export const ownerKey = () => process.env['OWNER_KEY'];

export function allowedOrigins(live: boolean) {
  const extra = (process.env['ALLOWED_ORIGINS'] ?? '').split(',').map(origin => origin.trim().replace(/\/+$/, '')).filter(Boolean);
  return [new URL(site.url).origin, ...extra, ...(live ? [] : ['http://localhost:4173', 'http://localhost:5173'])];
}
export const isLive = (context: Pick<Context, 'deploy'>) => context.deploy.context === 'production';

export function openBoard(context: Pick<Context, 'deploy' | 'site'>) {
  // Previews and local runs get their own storage, so testing never touches the real board.
  const open = (name: string) => netlifyStorage(getStore({ name: isLive(context) ? name : `${name}-test`, consistency: 'strong' }));
  const key = ownerKey(), url = process.env['EMAIL_API_URL'];
  return createBoard({
    shared: open('noticeboard'), hidden: open('noticeboard-private'),
    secret: key && key.length >= MIN_KEY ? key : `not-set-up:${context.site.id ?? 'local'}`,
    siteUrl: site.url,
    send: resend({ apiKey: process.env['RESEND_API_KEY'], to: process.env['NOTIFY_EMAIL'], from: process.env['EMAIL_FROM'], ...(url ? { url } : {}) }),
  });
}
