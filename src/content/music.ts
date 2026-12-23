// The record player's collection. Each entry becomes an album card in the music player.
// To add one: put the cover in public/images/music/ and add an entry, for example
//   { id: 'example-track', title: 'Song title', artist: 'Artist', album: 'Album',
//     albumArt: '/images/music/example-track.jpg',
//     spotifyUrl: 'https://open.spotify.com/track/…',  // plays inside an official Spotify embed
//     externalUrl: 'https://…',                         // any other listening page (opens a new tab)
//     audioFile: '/audio/example-track.mp3' },          // only audio you have the rights to share
// Entries with an empty title stay "coming soon" cards. Nothing ever plays automatically.
export interface MusicTrack {
  id: string; title: string; artist: string; album?: string;
  albumArt?: string; spotifyUrl?: string; externalUrl?: string;
  audioFile?: string; description?: string;
}
export const music: MusicTrack[] = [
  { id: 'after-hours', title: 'After Hours', artist: 'The Weeknd', album: 'After Hours (2020)',
    albumArt: '/images/music/after-hours.jpg', // drawn for this site, not the official cover
    spotifyUrl: 'https://open.spotify.com/track/2p8IUWQDrpjuFltbdgLOag' },
  { id: 'starboy', title: 'Starboy', artist: 'The Weeknd, with Daft Punk', album: 'Starboy (2016)',
    albumArt: '/images/music/starboy.jpg', // drawn for this site, not the official cover
    spotifyUrl: 'https://open.spotify.com/track/7MXVkk9YMctZqd1Srtv4MB' },
  { id: 'shape-of-you', title: 'Shape of You', artist: 'Ed Sheeran', album: '÷ (2017)',
    albumArt: '/images/music/shape-of-you.jpg', // drawn for this site, not the official cover
    spotifyUrl: 'https://open.spotify.com/track/7qiZfU4dY1lWllzX7mPBI3' },
  { id: 'perfect', title: 'Perfect', artist: 'Ed Sheeran', album: '÷ (2017)',
    albumArt: '/images/music/perfect.jpg', // drawn for this site, not the official cover
    spotifyUrl: 'https://open.spotify.com/track/0tgVpDi06FyKpA1z0VMD4v' },
  { id: 'photograph', title: 'Photograph', artist: 'Ed Sheeran', album: 'x (2014)',
    albumArt: '/images/music/photograph.jpg', // drawn for this site, not the official cover
    spotifyUrl: 'https://open.spotify.com/track/1HNkqx9Ahdgi1Ixy2xkKkL' },
  { id: 'maps', title: 'Maps', artist: 'Maroon 5', album: 'V (2014)',
    albumArt: '/images/music/maps.jpg', // drawn for this site, not the official cover
    spotifyUrl: 'https://open.spotify.com/track/4gbVRS8gloEluzf0GzDOFc' },
  { id: 'girls-like-you', title: 'Girls Like You', artist: 'Maroon 5, with Cardi B', album: 'Red Pill Blues, deluxe edition (2018)',
    albumArt: '/images/music/girls-like-you.jpg', // drawn for this site, not the official cover
    spotifyUrl: 'https://open.spotify.com/track/7fa9MBXhVfQ8P8Df9OEbD8' },
  { id: 'one-more-night', title: 'One More Night', artist: 'Maroon 5', album: 'Overexposed (2012)',
    albumArt: '/images/music/one-more-night.jpg', // drawn for this site, not the official cover
    spotifyUrl: 'https://open.spotify.com/track/6cpk00i5TxCqSeqNi2HuIe' },
  { id: 'all-of-me', title: 'All of Me', artist: 'John Legend', album: 'Love in the Future (2013)',
    albumArt: '/images/music/all-of-me.jpg', // drawn for this site, not the official cover
    spotifyUrl: 'https://open.spotify.com/track/3U4isOIWM3VvDubwSI3y7a' },
  { id: 'millions', title: 'Millions', artist: 'KSI', album: 'Dissimulation (2020)',
    albumArt: '/images/music/millions.jpg', // drawn for this site, not the official cover
    spotifyUrl: 'https://open.spotify.com/track/1tu6YHWBM5EuxxLyHCFzTc' },
  { id: 'the-moment', title: 'The Moment', artist: 'KSI', album: 'All Over the Place (2021)',
    albumArt: '/images/music/the-moment.jpg', // drawn for this site, not the official cover
    spotifyUrl: 'https://open.spotify.com/track/4j6tXMfcXoKKqCbQckk0Bo' },
  { id: 'dont-play', title: 'Don’t Play', artist: 'Anne-Marie, KSI and Digital Farm Animals', album: 'All Over the Place (2021)',
    albumArt: '/images/music/dont-play.jpg', // drawn for this site, not the official cover
    spotifyUrl: 'https://open.spotify.com/track/7amARHMVdrnwx0ugXZP3l4' },
  { id: 'holiday', title: 'Holiday', artist: 'KSI', album: 'All Over the Place (2021)',
    albumArt: '/images/music/holiday.jpg', // drawn for this site, not the official cover
    spotifyUrl: 'https://open.spotify.com/track/6nKuGlK8CUIbPSmOm0V1Kq' },
  { id: 'the-nights', title: 'The Nights', artist: 'Avicii', album: 'The Days / Nights (2014)',
    albumArt: '/images/music/the-nights.jpg', // drawn for this site, not the official cover
    spotifyUrl: 'https://open.spotify.com/track/0ct6r3EGTcMLPtrXHDvVjc' },
];

/** The official embed URL for an open.spotify.com track, album or playlist link, or null. */
export function spotifyEmbed(url?: string) {
  if (!url) return null;
  try { const parsed = new URL(url); const match = parsed.pathname.match(/^\/(?:intl-[a-z]+\/)?(track|album|playlist)\/([A-Za-z0-9]+)\/?$/);
    return parsed.hostname === 'open.spotify.com' && match ? `https://open.spotify.com/embed/${match[1]}/${match[2]}` : null;
  } catch { return null; }
}
