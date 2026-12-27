// The record player's collection. Each entry becomes an album card in the music player.
// Songs on Spotify show their official album cover, loaded from Spotify's own servers. `spareArt` is a picture
// drawn for this site, used only if that cover can't be loaded.
// To add one, add an entry, for example
//   { id: 'example-track', title: 'Song title', artist: 'Artist', album: 'Album',
//     albumArt: '/images/music/example-track.jpg',          // or cover('…'), see CONTENT_GUIDE.md section 9
//     spotifyUrl: 'https://open.spotify.com/track/…',  // plays through Spotify's own player
//     externalUrl: 'https://…',                         // any other listening page (opens a new tab)
//     audioFile: '/audio/example-track.mp3' },          // only audio you have the rights to share
// Entries with an empty title stay "coming soon" cards. Nothing ever plays automatically.
export interface MusicTrack {
  id: string; title: string; artist: string; album?: string;
  albumArt?: string; spareArt?: string; spotifyUrl?: string; externalUrl?: string;
  audioFile?: string; description?: string;
}
/** An album cover on Spotify, from the last 24 characters of its address there. */
const cover = (code: string) => `https://i.scdn.co/image/ab67616d0000b273${code}`;
/** The same cover at 300 pixels instead of 640, for the small label on the record. */
export const smallCover = (url?: string) => url?.replace('ab67616d0000b273', 'ab67616d00001e02');

export const music: MusicTrack[] = [
  { id: 'after-hours', title: 'After Hours', artist: 'The Weeknd', album: 'After Hours (2020)',
    albumArt: cover('8863bc11d2aa12b54f5aeb36'), spareArt: '/images/music/after-hours.jpg',
    spotifyUrl: 'https://open.spotify.com/track/2p8IUWQDrpjuFltbdgLOag' },
  { id: 'starboy', title: 'Starboy', artist: 'The Weeknd, with Daft Punk', album: 'Starboy (2016)',
    albumArt: cover('4718e2b124f79258be7bc452'), spareArt: '/images/music/starboy.jpg',
    spotifyUrl: 'https://open.spotify.com/track/7MXVkk9YMctZqd1Srtv4MB' },
  { id: 'shape-of-you', title: 'Shape of You', artist: 'Ed Sheeran', album: '÷ (2017)',
    albumArt: cover('ba5db46f4b838ef6027e6f96'), spareArt: '/images/music/shape-of-you.jpg',
    spotifyUrl: 'https://open.spotify.com/track/7qiZfU4dY1lWllzX7mPBI3' },
  { id: 'perfect', title: 'Perfect', artist: 'Ed Sheeran', album: '÷ (2017)',
    albumArt: cover('ba5db46f4b838ef6027e6f96'), spareArt: '/images/music/perfect.jpg',
    spotifyUrl: 'https://open.spotify.com/track/0tgVpDi06FyKpA1z0VMD4v' },
  { id: 'photograph', title: 'Photograph', artist: 'Ed Sheeran', album: 'x (2014)',
    albumArt: cover('13b3e37318a0c247b550bccd'), spareArt: '/images/music/photograph.jpg',
    spotifyUrl: 'https://open.spotify.com/track/1HNkqx9Ahdgi1Ixy2xkKkL' },
  { id: 'maps', title: 'Maps', artist: 'Maroon 5', album: 'V (2014)',
    albumArt: cover('442b53773d50e1b5369bb16c'), spareArt: '/images/music/maps.jpg',
    spotifyUrl: 'https://open.spotify.com/track/4gbVRS8gloEluzf0GzDOFc' },
  { id: 'girls-like-you', title: 'Girls Like You', artist: 'Maroon 5, with Cardi B', album: 'Red Pill Blues, deluxe edition (2018)',
    albumArt: cover('deae7d931928fc1543e70203'), spareArt: '/images/music/girls-like-you.jpg',
    spotifyUrl: 'https://open.spotify.com/track/7fa9MBXhVfQ8P8Df9OEbD8' },
  { id: 'one-more-night', title: 'One More Night', artist: 'Maroon 5', album: 'Overexposed (2012)',
    albumArt: cover('fc8633e22a7dba6aab817bff'), spareArt: '/images/music/one-more-night.jpg',
    spotifyUrl: 'https://open.spotify.com/track/6cpk00i5TxCqSeqNi2HuIe' },
  { id: 'all-of-me', title: 'All of Me', artist: 'John Legend', album: 'Love in the Future (2013)',
    albumArt: cover('bdcc3b587b5249932bc415c2'), spareArt: '/images/music/all-of-me.jpg',
    spotifyUrl: 'https://open.spotify.com/track/3U4isOIWM3VvDubwSI3y7a' },
  { id: 'millions', title: 'Millions', artist: 'KSI', album: 'Dissimulation (2020)',
    albumArt: cover('a3cd781f98c286dcccf6f3ab'), spareArt: '/images/music/millions.jpg',
    spotifyUrl: 'https://open.spotify.com/track/1tu6YHWBM5EuxxLyHCFzTc' },
  { id: 'the-moment', title: 'The Moment', artist: 'KSI', album: 'All Over the Place (2021)',
    albumArt: cover('918d75d6aac2a25ad9d1191c'), spareArt: '/images/music/the-moment.jpg',
    spotifyUrl: 'https://open.spotify.com/track/4j6tXMfcXoKKqCbQckk0Bo' },
  { id: 'dont-play', title: 'Don’t Play', artist: 'Anne-Marie, KSI and Digital Farm Animals', album: 'All Over the Place (2021)',
    albumArt: cover('918d75d6aac2a25ad9d1191c'), spareArt: '/images/music/dont-play.jpg',
    spotifyUrl: 'https://open.spotify.com/track/7amARHMVdrnwx0ugXZP3l4' },
  { id: 'holiday', title: 'Holiday', artist: 'KSI', album: 'All Over the Place (2021)',
    albumArt: cover('4128a48270cd407a81fef739'), spareArt: '/images/music/holiday.jpg',
    spotifyUrl: 'https://open.spotify.com/track/6nKuGlK8CUIbPSmOm0V1Kq' },
  { id: 'the-nights', title: 'The Nights', artist: 'Avicii', album: 'The Days / Nights (2014)',
    albumArt: cover('0ae4f4d42e4a09f3a29f64ad'), spareArt: '/images/music/the-nights.jpg',
    spotifyUrl: 'https://open.spotify.com/track/0ct6r3EGTcMLPtrXHDvVjc' },
];
