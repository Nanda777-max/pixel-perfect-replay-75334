// For the owner only: lists what's on the noticeboard and removes anything by number.
// Run it with `npm run noticeboard`. It asks for the owner key, which is never saved or shown.
import readline from 'node:readline';
import { Writable } from 'node:stream';
import { site } from '../src/content/site.ts';

const say = (text = '') => process.stdout.write(`${text}\n`);
const address = (process.env.BOARD_API ?? site.boardApi).replace(/\/+$/, '');
if (!address) { say('The noticeboard has no address yet. Fill in `boardApi` in src/content/site.ts first.'); process.exit(1); }

function askHidden(question) {
  process.stdout.write(question);
  const silent = readline.createInterface({ input: process.stdin, output: new Writable({ write: (_chunk, _encoding, done) => done() }), terminal: true });
  return new Promise(resolve => silent.question('', answer => { silent.close(); say(); resolve(answer.trim()); }));
}
const key = process.env.OWNER_KEY ?? await askHidden('Owner key (it stays hidden as you type or paste): ');
// Dots and dashes that a password app or the clipboard added would otherwise be an unreadable error.
if (!/^[\x21-\x7e]+$/.test(key)) { say('That key has characters a key can’t have. Please copy it again.'); process.exit(1); }

const call = async (method, query = '') => {
  const response = await fetch(`${address}/api/owner/items${query}`, { method, headers: { authorization: `Bearer ${key}` } })
    .catch(() => { say(`Couldn’t reach ${address}. Please check your connection.`); process.exit(1); });
  const reply = await response.json().catch(() => ({ message: `Unexpected reply (${response.status}).` }));
  if (!response.ok) { say(reply.message); if (method === 'GET') process.exit(1); }
  return reply;
};
const input = readline.createInterface({ input: process.stdin });
const lines = input[Symbol.asyncIterator]();
const ask = async question => { process.stdout.write(question); return ((await lines.next()).value ?? '').trim(); };

for (;;) {
  const { notes, reviews, waiting } = await call('GET');
  const items = [...notes.map(item => ({ kind: 'notes', label: 'Note', ...item })), ...reviews.map(item => ({ kind: 'reviews', label: 'Review', ...item }))];
  say(`\n${notes.length} note(s) and ${reviews.length} review(s) on the board.\n`);
  items.forEach((item, i) => say(`${String(i + 1).padStart(3)}. ${item.label}, ${item.name}, ${new Date(item.createdAt).toLocaleString('en-AU')}\n     ${item.message.replace(/\n/g, '\n     ')}`));
  if (waiting.length) { say(`\n${waiting.length} email(s) not delivered yet. They are retried every hour:`); waiting.forEach(mail => say(`   - ${mail.subject}\n     ${mail.text.replace(/\n/g, '\n     ')}`)); }
  if (!items.length) break;
  const choice = await ask('\nNumber to remove, or Enter to finish: ');
  if (!choice) break;
  const item = items[Number(choice) - 1];
  if (!item) { say('There’s no such number.'); continue; }
  if (/^y(es)?$/i.test(await ask(`Remove “${item.message.slice(0, 60)}” by ${item.name} for good? (y/n) `))) say((await call('DELETE', `?item=${item.kind}/${item.id}`)).message);
}
input.close();
