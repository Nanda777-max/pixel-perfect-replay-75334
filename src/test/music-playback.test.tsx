import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import MusicPlayer, { RoomSoundButton } from '@/components/mindscape/MusicPlayer';
import { music } from '@/content/music';
import { musicPlayer } from '@/lib/music-player';
import type { SpotifyRemote, SpotifyUpdate } from '@/lib/spotify-remote';

/** A stand-in for Spotify's player, with the same remote control. */
const listeners: Record<string, (e: { data: SpotifyUpdate }) => void> = {};
const remote = {
  loadUri: vi.fn(), play: vi.fn(), pause: vi.fn(() => tell(true)), resume: vi.fn(() => tell(false)), destroy: vi.fn(),
  addListener: (name: string, fn: (e: { data: SpotifyUpdate }) => void) => { listeners[name] = fn; },
};
const tell = (isPaused: boolean) => act(() => listeners['playback_update']?.({ data: { isPaused, isBuffering: false, position: 5000, duration: 30000 } }));
const createController = vi.fn((el: HTMLElement, _options: unknown, ready: (c: SpotifyRemote) => void) => { const frame = document.createElement('iframe'); el.replaceWith(frame); ready(remote); });

const press = async (name: string) => { await act(async () => { fireEvent.click(screen.getAllByRole('button', { name })[0]!); }); };

describe('music that keeps playing', () => {
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  beforeEach(() => {
    musicPlayer.reset(); musicPlayer.select(0); vi.clearAllMocks();
    const script = vi.spyOn(document.head, 'appendChild').mockImplementation(node => { queueMicrotask(() => window.onSpotifyIframeApiReady?.({ createController })); return node; });
    return () => script.mockRestore();
  });

  it('asks Spotify for nothing until play is pressed', () => {
    render(<MusicPlayer open onClose={() => {}} />);
    expect(createController).not.toHaveBeenCalled();
    expect(document.querySelector('iframe')).toBeNull();
  });
  it('keeps the same Spotify player, still playing, when the window is closed', async () => {
    const view = render(<><MusicPlayer open onClose={() => {}} /><RoomSoundButton /></>);
    await press('Play'); tell(false);
    const frame = document.querySelector('iframe'); expect(frame).not.toBeNull();
    view.rerender(<><MusicPlayer open={false} onClose={() => {}} /><RoomSoundButton /></>);
    expect(document.querySelector('iframe')).toBe(frame);
    expect(remote.pause).not.toHaveBeenCalled(); expect(remote.destroy).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
    await press('Pause the record'); expect(remote.pause).toHaveBeenCalledTimes(1);
  });
  it('lets you look through other songs without stopping this one, and plays the new one when asked', async () => {
    render(<MusicPlayer open onClose={() => {}} />);
    await press('Play'); tell(false);
    await press('Next track');
    expect(remote.pause).not.toHaveBeenCalled(); expect(screen.getByText(`Still playing: ${music[0]!.title}`)).toBeTruthy();
    await press('Play');
    expect(remote.loadUri).toHaveBeenCalledWith(`spotify:track:${music[1]!.spotifyUrl!.split('/').pop()}`);
    expect(createController).toHaveBeenCalledTimes(1);
  });
  it('pauses and carries on from the big button', async () => {
    render(<MusicPlayer open onClose={() => {}} />);
    await press('Play'); tell(false);
    await press('Pause'); expect(remote.pause).toHaveBeenCalled();
    await press('Play'); expect(remote.resume).toHaveBeenCalled();
  });
  it('ignores the arrow and Escape keys while the window is closed', () => {
    const close = vi.fn(); render(<MusicPlayer open={false} onClose={close} />);
    fireEvent.keyDown(document, { key: 'Escape' }); fireEvent.keyDown(document, { key: 'ArrowRight' });
    expect(close).not.toHaveBeenCalled(); expect(musicPlayer.state().index).toBe(0);
  });
});
