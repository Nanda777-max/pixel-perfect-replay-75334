// One shared player, so the 3D turntable, the room's sound button and the music window always agree.
// Local files (MusicTrack.audioFile) play in an audio element; Spotify links play in Spotify's own
// embedded player. Either way the song carries on when the window closes, until someone pauses it.
import { useSyncExternalStore } from 'react';
import { music, type MusicTrack } from '@/content/music';
import { withBase } from '@/content/media';
import { loadSpotify, spotifyUri, type SpotifyRemote } from './spotify-remote';

interface State {
  /** The song being looked at in the window. */
  index: number;
  /** The song on the turntable, playing or paused. */
  current: number | null;
  playing: boolean; starting: boolean; time: number; duration: number; volume: number; muted: boolean; error: string;
}
const START: State = { index: 0, current: null, playing: false, starting: false, time: 0, duration: 0, volume: 0.8, muted: false, error: '' };
let state = START;
const listeners = new Set<() => void>();
let audio: HTMLAudioElement | null = null;
let remote: SpotifyRemote | null = null;
let place: HTMLElement | null = null;
let slow: ReturnType<typeof setTimeout> | undefined;

function set(patch: Partial<State>) { state = { ...state, ...patch }; listeners.forEach(l => l()); }
function element() {
  if (audio || typeof Audio === 'undefined') return audio;
  audio = new Audio();
  audio.preload = 'none';
  audio.addEventListener('play', () => set({ playing: true, starting: false, error: '' }));
  audio.addEventListener('pause', () => onFile() && set({ playing: false }));
  audio.addEventListener('ended', () => set({ playing: false, time: 0 }));
  audio.addEventListener('timeupdate', () => onFile() && set({ time: audio!.currentTime }));
  audio.addEventListener('loadedmetadata', () => set({ duration: audio!.duration || 0 }));
  audio.addEventListener('error', () => onFile() && set({ playing: false, starting: false, error: 'This audio file could not be loaded.' }));
  return audio;
}
const current = (): MusicTrack | undefined => (state.current === null ? undefined : music[state.current]);
const onFile = () => Boolean(current()?.audioFile);

async function playFile(track: MusicTrack) {
  const a = element(); if (!a) return;
  const src = withBase(track.audioFile!);
  if (!a.src.endsWith(src)) a.src = src;
  a.volume = state.volume; a.muted = state.muted;
  try { await a.play(); } catch { set({ playing: false, starting: false, error: 'Playback was blocked or the file is missing.' }); }
}

/** Some browsers only let a song start from a press inside Spotify's player, so say so if nothing happens. */
function expectSound() {
  clearTimeout(slow);
  slow = setTimeout(() => { if (state.starting) set({ starting: false, error: 'Press play in the Spotify player below to start it.' }); }, 7000);
}
async function playSpotify(uri: string) {
  expectSound();
  if (remote) { remote.loadUri(uri); remote.play(); return; }
  try {
    const api = await loadSpotify(); if (!place || remote) return;
    const el = document.createElement('div'); place.replaceChildren(el);
    api.createController(el, { uri: spotifyUri(current()?.spotifyUrl) ?? uri, width: '100%', height: 152 }, made => {
      remote = made;
      made.addListener('ready', () => { if (state.starting) made.play(); });
      made.addListener('playback_update', ({ data }) => {
        if (onFile()) return;
        const playing = !data.isPaused;
        if (playing) clearTimeout(slow);
        if (playing !== state.playing || (playing && (state.starting || state.error))) set({ playing, ...(playing ? { starting: false, error: '' } : {}) });
      });
    });
  } catch { clearTimeout(slow); set({ starting: false, current: null, error: 'Spotify could not be reached. Use the link below instead.' }); }
}

export const musicPlayer = {
  state: () => state,
  /** Look at another song. Whatever is playing carries on. */
  select(index: number) { const i = (index + music.length) % music.length; if (i !== state.index) set({ index: i, error: '' }); },
  next() { musicPlayer.select(state.index + 1); },
  previous() { musicPlayer.select(state.index - 1); },
  /** The big button: plays the song being looked at, or pauses it if it is the one playing. */
  toggle() {
    const track = music[state.index]; const uri = spotifyUri(track?.spotifyUrl);
    if (!track?.audioFile && !uri) return;
    if (state.current === state.index && !state.error) { musicPlayer.toggleCurrent(); return; }
    if (onFile() && !track?.audioFile) audio?.pause();
    if (track?.audioFile && remote && !onFile()) remote.pause();
    set({ current: state.index, playing: false, starting: true, time: 0, duration: 0, error: '' });
    if (track?.audioFile) void playFile(track); else void playSpotify(uri!);
  },
  /** Pauses or carries on with the song on the turntable. */
  toggleCurrent() {
    if (state.playing) { musicPlayer.pause(); return; }
    const track = current(); if (!track) return;
    if (track.audioFile) void playFile(track); else remote?.resume();
  },
  pause() { if (onFile()) audio?.pause(); else remote?.pause(); },
  seek(seconds: number) { if (audio && state.duration) audio.currentTime = seconds; },
  setVolume(volume: number) { set({ volume, muted: volume === 0 }); if (audio) { audio.volume = volume; audio.muted = volume === 0; } },
  toggleMute() { set({ muted: !state.muted }); if (audio) audio.muted = state.muted; },
  /** Where Spotify's player sits. It must stay on the page: moving or removing it stops the song. */
  spotifyPlace(el: HTMLElement | null) { place = el; if (!el && remote) musicPlayer.reset(); },
  reset() { clearTimeout(slow); audio?.pause(); remote?.destroy(); remote = null; set({ ...START, index: state.index }); },
};

export function useMusicPlayer() {
  return useSyncExternalStore(l => { listeners.add(l); return () => listeners.delete(l); }, () => state, () => state);
}
