// Owner only. Everything here needs OWNER_KEY, or the signed link from a notification email.
import { handleOwner } from '../board/http';
import { openBoard, ownerKey, type Context } from '../board/setup';

export default (request: Request, context: Context) => handleOwner(request, openBoard(context), ownerKey());

export const config = { path: ['/api/owner/items', '/api/owner/remove'], rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
