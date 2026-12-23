// GET /api/notes: the notes from the last seven days. POST /api/notes: pin a new one.
import { handlePublic } from '../board/http';
import { allowedOrigins, isLive, openBoard, type Context } from '../board/setup';

export default (request: Request, context: Context) =>
  handlePublic('notes', request, { ip: context.ip, waitUntil: work => context.waitUntil(work) }, openBoard(context), allowedOrigins(isLive(context)));

// At most 60 requests a minute from one address, before the code's own, stricter posting limits.
export const config = { path: '/api/notes', rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
