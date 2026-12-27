// The record player's music deck: a swipeable album-card carousel with honest playback.
// Local audio (MusicTrack.audioFile) and Spotify links both play here and spin the 3D turntable; other
// links open externally. Nothing ever autoplays. Once opened, the window stays on the page when it is
// closed, only hidden: taking Spotify's player away would stop the song.
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, ChevronLeft, ChevronRight, Disc3, Pause, Play, SkipBack, SkipForward, Volume2, VolumeX, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SafeImage } from './SafeImage';
import { music } from '@/content/music';
import { musicPlayer, useMusicPlayer } from '@/lib/music-player';
import { spotifyUri } from '@/lib/spotify-remote';

const time = (s: number) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00');

export default function MusicPlayer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const player = useMusicPlayer();
  const track = music[player.index];
  const [drag, setDrag] = useState(0);
  const start = useRef<number | null>(null);
  const spotify = Boolean(spotifyUri(track?.spotifyUrl));
  const here = player.current === player.index; // the song being looked at is the one on the turntable
  const playingHere = here && player.playing;
  const elsewhere = !here && player.current !== null && player.playing ? music[player.current] : undefined;
  const onSpotify = player.current !== null && !music[player.current]?.audioFile;
  const ready = Boolean(track?.title);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowRight') musicPlayer.next(); if (e.key === 'ArrowLeft') musicPlayer.previous(); };
    document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key);
  }, [open, onClose]);

  // The pointer is only captured once it is really dragging. Capturing on the press would take the click away from the arrows and covers.
  const onDown = (e: React.PointerEvent) => { start.current = e.clientX; };
  const onMove = (e: React.PointerEvent) => {
    if (start.current === null) return;
    if (!e.buttons) { start.current = null; setDrag(0); return; } // let go outside the carousel
    const moved = e.clientX - start.current;
    if (!drag && Math.abs(moved) < 6) return;
    if (!drag) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag(moved);
  };
  const onUp = () => { if (Math.abs(drag) > 45) (drag < 0 ? musicPlayer.next : musicPlayer.previous)(); start.current = null; setDrag(0); };

  return <div className={`panel-shade music-shade ${open ? '' : 'is-away'}`} inert={!open} aria-hidden={!open} onClick={onClose}>
    <section className="music-deck" role="dialog" aria-modal="true" aria-label="On the turntable" onClick={e => e.stopPropagation()}>
      <header className="music-header"><Button variant="ghost" onClick={onClose}><ArrowLeft />Back to the room</Button><div><span className="eyebrow">The record player</span><h2>On the turntable</h2></div><Button variant="ghost" size="icon" aria-label="Close music player" onClick={onClose}><X /></Button></header>

      <div className="carousel" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onDragStart={e => e.preventDefault()} aria-roledescription="carousel">
        {music.map((t, i) => {
          let offset = i - player.index; const n = music.length;
          if (offset > n / 2) offset -= n; if (offset < -n / 2) offset += n;
          const o = offset + drag / 220;
          if (Math.abs(offset) > 2) return null;
          return <button type="button" key={t.id} className="album-card" data-active={i === player.index} aria-label={`${t.title || 'Coming soon'}${t.artist ? ' by ' + t.artist : ''}`} aria-current={i === player.index}
            onClick={() => { if (Math.abs(drag) < 5) musicPlayer.select(i); }}
            style={{ transform: `translateX(calc(-50% + ${o * 62}%)) rotateY(${-o * 24}deg) scale(${1 - Math.min(Math.abs(o), 2) * 0.13})`, zIndex: 10 - Math.round(Math.abs(o) * 2), opacity: 1 - Math.min(Math.abs(o), 2) * 0.28, transition: drag ? 'none' : undefined }}>
            <SafeImage src={t.albumArt} alt={t.title ? `Album cover for ${t.title}` : 'A song still being chosen'} fit="cover" ratio="1 / 1" fallback={<SafeImage src={t.spareArt} alt={`Artwork for ${t.title || 'a song still being chosen'}`} fit="cover" ratio="1 / 1" fallback={<div className="album-art-placeholder"><Disc3 size={44} strokeWidth={1} /></div>} />} />
            <span className="album-card-title">{t.title || 'Coming soon'}</span>
            <span className="album-card-artist">{t.artist || 'Track still being chosen'}</span>
          </button>;
        })}
        <Button variant="ghost" size="icon" className="carousel-arrow carousel-prev" aria-label="Previous track" onClick={musicPlayer.previous}><ChevronLeft /></Button>
        <Button variant="ghost" size="icon" className="carousel-arrow carousel-next" aria-label="Next track" onClick={musicPlayer.next}><ChevronRight /></Button>
      </div>

      <div className="now-playing">
        <div className="track-info"><strong>{track?.title || 'Coming soon'}</strong><span>{[track?.artist, track?.album].filter(Boolean).join(' · ') || 'This slot is waiting for a song.'}</span></div>
        <div className="transport">
          <Button variant="ghost" size="icon" aria-label="Previous track" onClick={musicPlayer.previous}><SkipBack /></Button>
          <Button size="icon" className="play-button" aria-label={playingHere ? 'Pause' : 'Play'} aria-busy={here && player.starting} disabled={!track?.audioFile && !spotify} title={track?.audioFile || spotify ? undefined : 'No audio for this track'} onClick={musicPlayer.toggle}>{playingHere ? <Pause /> : <Play />}</Button>
          <Button variant="ghost" size="icon" aria-label="Next track" onClick={musicPlayer.next}><SkipForward /></Button>
        </div>
        {elsewhere && <p className="track-description">Still playing: {elsewhere.title}</p>}
        {here && player.starting && <p className="track-description" role="status">Starting…</p>}
        {here && track?.audioFile && <div className="progress-row">
          <span>{time(player.time)}</span>
          <input type="range" aria-label="Playback position" min={0} max={player.duration || 0} step={0.1} value={player.time} disabled={!player.duration} onChange={e => musicPlayer.seek(Number(e.target.value))} />
          <span>{time(player.duration)}</span>
          <Button variant="ghost" size="icon" aria-label={player.muted ? 'Unmute' : 'Mute'} onClick={musicPlayer.toggleMute}>{player.muted ? <VolumeX /> : <Volume2 />}</Button>
          <input className="volume" type="range" aria-label="Volume" min={0} max={1} step={0.05} value={player.muted ? 0 : player.volume} onChange={e => musicPlayer.setVolume(Number(e.target.value))} />
        </div>}
        {player.error && <p className="form-feedback" role="status">{player.error}</p>}
        {track?.description && <p className="track-description">{track.description}</p>}
        <div className="external-playback">
          <div className={`spotify-place ${onSpotify ? 'is-out' : ''}`} ref={musicPlayer.spotifyPlace} />
          {spotify && <small>Plays through Spotify, and keeps playing when you go back to the room. Without a Spotify login you hear a preview. <a href={track!.spotifyUrl} target="_blank" rel="noreferrer">Open in Spotify</a></small>}
        </div>
        {track?.externalUrl && <a className="external-link" href={track.externalUrl} target="_blank" rel="noreferrer">Listen externally <ArrowUpRight size={13} /><small>Opens in a new tab</small></a>}
        {!ready && <p className="track-description">Songs will appear here as they’re added.</p>}
      </div>
    </section>
  </div>;
}

/** Room toolbar sound control: pauses the record, or carries on with it. Disabled until one has been played. */
export function RoomSoundButton() {
  const { playing, current } = useMusicPlayer();
  const label = playing ? 'Pause the record' : current === null ? 'No music playing' : 'Carry on playing the record';
  return <Button variant="ghost" size="icon" title={label} aria-label={label} disabled={current === null} onClick={musicPlayer.toggleCurrent}>{playing ? <Volume2 /> : <VolumeX />}</Button>;
}
