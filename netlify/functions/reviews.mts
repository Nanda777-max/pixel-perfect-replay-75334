// GET /api/reviews: everyone's reviews. POST /api/reviews: leave one.
import { handlePublic } from '../board/http';
import { allowedOrigins, isLive, openBoard, type Context } from '../board/setup';

export default (request: Request, context: Context) =>
  handlePublic('reviews', request, { ip: context.ip, waitUntil: work => context.waitUntil(work) }, openBoard(context), allowedOrigins(isLive(context)));

// At most 60 requests a minute from one address, before the code's own, stricter posting limits.
export const config = { path: '/api/reviews', rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
