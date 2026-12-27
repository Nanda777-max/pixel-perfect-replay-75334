// Spotify's own remote control for its embedded player (the "iFrame API").
// Nothing is asked of Spotify until a visitor presses play. The player stays on the page once made,
// so a song carries on after the record player's window is closed.
// Guide: https://developer.spotify.com/documentation/embeds/references/iframe-api
export interface SpotifyUpdate { isPaused: boolean; isBuffering: boolean; position: number; duration: number }
export interface SpotifyRemote {
  loadUri(uri: string): void; play(): void; pause(): void; resume(): void; destroy(): void;
  addListener(event: 'ready' | 'playback_update', then: (e: { data: SpotifyUpdate }) => void): void;
}
export interface SpotifyApi { createController(el: HTMLElement, options: { uri: string; width: string; height: number }, then: (remote: SpotifyRemote) => void): void }
declare global { interface Window { onSpotifyIframeApiReady?: (api: SpotifyApi) => void } }

let api: Promise<SpotifyApi> | null = null;
export function loadSpotify() {
  return (api ??= new Promise<SpotifyApi>((resolve, reject) => {
    const fail = () => { api = null; reject(new Error('Spotify did not load')); }; // so the next press tries again
    const limit = setTimeout(fail, 12000);
    window.onSpotifyIframeApiReady = ready => { clearTimeout(limit); resolve(ready); };
    const script = document.createElement('script');
    script.src = 'https://open.spotify.com/embed/iframe-api/v1'; script.async = true;
    script.onerror = () => { clearTimeout(limit); script.remove(); fail(); };
    document.head.appendChild(script);
  }));
}

/** 'spotify:track:…' for an open.spotify.com track, album or playlist link, or null. */
export function spotifyUri(url?: string) {
  if (!url) return null;
  try {
    const { hostname, pathname } = new URL(url); const m = pathname.match(/^\/(?:intl-[a-z]+\/)?(track|album|playlist)\/([A-Za-z0-9]+)\/?$/);
    return hostname === 'open.spotify.com' && m ? `spotify:${m[1]}:${m[2]}` : null;
  } catch { return null; }
}
