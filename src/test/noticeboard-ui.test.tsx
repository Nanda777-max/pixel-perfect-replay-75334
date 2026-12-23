import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Noticeboard from '@/components/mindscape/Noticeboard';
import Visitors from '@/components/mindscape/Visitors';
import { forgetBoard } from '@/lib/board-client';

type Reply = { status: number; body: unknown };
let replies: Record<string, Reply | 'offline'>, calls: { url: string; body: Record<string, unknown> }[];
const saved = { id: '1796092200000-aaaaaaaaaaaa', name: 'Asha', message: 'Hello from Kochi', colour: 'rose', createdAt: '2026-12-01T02:30:00.000Z' };
const show = (tab: 'guestbook' | 'reviews' | 'work' = 'guestbook') => render(<Noticeboard start={tab} onClose={() => {}} />);
const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  forgetBoard(); vi.stubEnv('VITE_BOARD_API', 'https://board.example');
  calls = []; replies = { 'GET notes': { status: 200, body: { items: [] } }, 'GET reviews': { status: 200, body: { items: [] } } };
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'; if (init?.body) calls.push({ url, body: JSON.parse(String(init.body)) });
    const reply = replies[`${method} ${url.split('/api/')[1]}`]; if (!reply || reply === 'offline') throw new TypeError('Failed to fetch');
    return new Response(JSON.stringify(reply.body), { status: reply.status });
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe('the noticeboard', () => {
  it('shows notes with who wrote them and when', async () => {
    replies['GET notes'] = { status: 200, body: { items: [saved] } }; show();
    const note = await screen.findByText('Hello from Kochi'); const card = note.closest('article')!;
    expect(within(card).getByText('Asha')).toBeInTheDocument(); expect(card.querySelector('time')).toHaveAttribute('datetime', saved.createdAt); expect(card.querySelector('time')!.textContent).toMatch(/2026/);
  });
  it('shows visitors’ code as text, never as part of the page', async () => {
    replies['GET notes'] = { status: 200, body: { items: [{ ...saved, message: '<img src=x onerror=alert(1)>' }] } }; show();
    expect(await screen.findByText('<img src=x onerror=alert(1)>')).toBeInTheDocument(); expect(document.querySelector('article img')).toBeNull();
  });
  it('posts a note, confirms it and pins it to the board', async () => {
    replies['POST notes'] = { status: 201, body: { message: 'Your note is on the board.', item: saved } }; show();
    fireEvent.click(await screen.findByRole('button', { name: 'Post a Note' }));
    type(/^Your message/, 'Hello from Kochi'); type(/^Your name/, 'Asha'); type(/^Email/, 'asha@private.example'); fireEvent.click(screen.getByRole('radio', { name: /rose/i })); fireEvent.click(screen.getByRole('button', { name: 'Pin it to the board' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Your note is on the board.'); expect(screen.getByText('Hello from Kochi').closest('article')).toBeInTheDocument();
    expect(calls).toEqual([{ url: 'https://board.example/api/notes', body: { message: 'Hello from Kochi', name: 'Asha', email: 'asha@private.example', colour: 'rose', check: '' } }]);
    expect(document.body.textContent).not.toContain('private.example');
  });
  it('points at what’s missing before sending anything', async () => {
    show(); fireEvent.click(await screen.findByRole('button', { name: 'Post a Note' })); type(/^Your name/, 'Asha'); fireEvent.click(screen.getByRole('button', { name: 'Pin it to the board' }));
    expect(await screen.findByText('Please add a message.')).toBeInTheDocument(); expect(screen.getByLabelText(/^Your message/)).toHaveAttribute('aria-invalid', 'true'); expect(screen.getByLabelText(/^Your message/)).toHaveFocus(); expect(calls).toHaveLength(0);
  });
  it('drops each complaint as soon as that box is being fixed', async () => {
    show(); fireEvent.click(await screen.findByRole('button', { name: 'Post a Note' })); fireEvent.click(screen.getByRole('button', { name: 'Pin it to the board' })); await screen.findByText('Please add a message.');
    type(/^Your message/, 'Hi'); expect(screen.queryByText('Please add a message.')).toBeNull(); expect(screen.getByText('Please add your name.')).toBeInTheDocument();
  });
  it('keeps what was typed when sending fails', async () => {
    replies['POST notes'] = 'offline'; show(); fireEvent.click(await screen.findByRole('button', { name: 'Post a Note' }));
    type(/^Your message/, 'Hello from Kochi'); type(/^Your name/, 'Asha'); fireEvent.click(screen.getByRole('button', { name: 'Pin it to the board' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/couldn’t be sent/); expect(screen.getByLabelText(/^Your message/)).toHaveValue('Hello from Kochi');
  });
  it('passes on the board’s own reason, such as posting too often', async () => {
    replies['POST notes'] = { status: 429, body: { message: 'Please wait ten minutes, then try again.' } }; show(); fireEvent.click(await screen.findByRole('button', { name: 'Post a Note' }));
    type(/^Your message/, 'Hi'); type(/^Your name/, 'Asha'); fireEvent.click(screen.getByRole('button', { name: 'Pin it to the board' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Please wait ten minutes');
  });
  it('says so, with a way to retry, when the notes can’t be loaded', async () => {
    replies['GET notes'] = 'offline'; show(); const retry = await screen.findByRole('button', { name: 'Try again' });
    replies['GET notes'] = { status: 200, body: { items: [saved] } }; fireEvent.click(retry); expect(await screen.findByText('Hello from Kochi')).toBeInTheDocument();
  });
  it('offers no form while the service isn’t connected', () => {
    vi.stubEnv('VITE_BOARD_API', ''); show(); expect(screen.queryByRole('button', { name: 'Post a Note' })).toBeNull(); expect(screen.getByText(/isn’t open yet/)).toBeInTheDocument();
  });
});

describe('reviews and work', () => {
  it('leaves a review with stars', async () => {
    replies['POST reviews'] = { status: 201, body: { message: 'Thank you! Your review is up.', item: { ...saved, message: 'Great teammate', rating: 4 } } }; show('reviews');
    fireEvent.click(await screen.findByRole('button', { name: 'Leave a Review' })); type(/^Your review/, 'Great teammate'); type(/^Your name/, 'Asha'); fireEvent.click(screen.getByRole('radio', { name: '4 stars' })); fireEvent.click(screen.getByRole('button', { name: 'Post my review' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Your review is up'); expect(screen.getByLabelText('4 out of 5 stars')).toBeInTheDocument(); expect(calls[0]!.body['rating']).toBe(4);
  });
  it('sends a work enquiry privately', async () => {
    replies['POST enquiries'] = { status: 201, body: { message: 'Thank you. Your enquiry has been received, and it stays private.' } }; show('work');
    type(/^Your name/, 'Lee'); type(/^Email/, 'lee@company.example'); type(/^Subject/, 'A data role'); type(/^Your message/, 'Could we talk?'); type(/^Organisation/, 'Company'); fireEvent.click(screen.getByRole('button', { name: 'Send enquiry' }));
    expect(await screen.findByRole('status')).toHaveTextContent('stays private'); expect(calls[0]).toEqual({ url: 'https://board.example/api/enquiries', body: { name: 'Lee', email: 'lee@company.example', subject: 'A data role', message: 'Could we talk?', organisation: 'Company', check: '' } }); expect(document.body.textContent).not.toContain('Could we talk?');
  });
  it('makes all three easy to find on the home page, with the newest reviews', async () => {
    replies['GET reviews'] = { status: 200, body: { items: [{ ...saved, message: 'Great teammate', rating: 5 }] } }; const open = vi.fn(); render(<Visitors onSelect={open} />);
    for (const [name, id] of [['Post a Note', 'guestbook'], ['Leave a Review', 'reviews'], ['Contact Me for Work', 'work']] as const) { fireEvent.click(screen.getByRole('button', { name: new RegExp(name) })); expect(open).toHaveBeenLastCalledWith(id); }
    await waitFor(() => expect(screen.getByText('Great teammate')).toBeInTheDocument());
  });
  it('stays off the home page while the service isn’t connected', () => { vi.stubEnv('VITE_BOARD_API', ''); const { container } = render(<Visitors onSelect={() => {}} />); expect(container).toBeEmptyDOMElement(); });
});
