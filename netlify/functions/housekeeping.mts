// Runs every hour: deletes notes older than seven days and retries any email that failed.
// Netlify only runs this on the published site, and it can't be reached from the web.
import { openBoard, type Context } from '../board/setup';

export default async (_request: Request, context: Context) => {
  const board = openBoard(context);
  const removed = await board.tidy();
  await board.sendWaiting();
  console.log(`Housekeeping done. Expired notes removed: ${removed}. Emails still waiting: ${(await board.waiting()).length}.`);
};

export const config = { schedule: '@hourly' };
