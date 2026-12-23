// POST /api/enquiries: a private message to the owner. There is no way to read these back.
import { handlePublic } from '../board/http';
import { allowedOrigins, isLive, openBoard, type Context } from '../board/setup';

export default (request: Request, context: Context) =>
  handlePublic('enquiries', request, { ip: context.ip, waitUntil: work => context.waitUntil(work) }, openBoard(context), allowedOrigins(isLive(context)));

// At most 20 requests a minute from one address, before the code's own, stricter posting limits.
export const config = { path: '/api/enquiries', rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
