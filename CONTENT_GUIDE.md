# My Mindscape content guide

This guide is for updating the site without touching the 3D code. Everything personal lives in two places:

- **Files** in `public/` (images, audio). `public/images/posters/dune.jpg` is served at `/images/posters/dune.jpg`.
- **Content files** in `src/content/` (titles, descriptions, links, which countries you've visited).

You never need to edit anything in `src/components/`.

## When do changes appear?

| Where you're looking | After adding a file or editing a content file |
|---|---|
| Local preview (`npm run dev`) | The page reloads by itself. If a brand-new file still doesn't show, stop and restart `npm run dev`. |
| Lovable preview / published site | Commit and push to GitHub `main` (Lovable syncs it), then press **Publish → Update** in Lovable. The list of images is captured when the site is built, so new images on the live site always need this redeploy. |

## What updates automatically, and what needs a content entry

| Content | Folder | Content file | What happens |
|---|---|---|---|
| Profile photo | `public/images/profile/` | none | `portrait.jpg` (or `.png`, `.webp`) appears in the desk frame and the "A little about me" panel. No file → drawn placeholder. |
| Character reference | `public/images/profile/` | none (`character.ts` holds the written description) | `character-ref.jpg` is kept for the future 3D character. It is never displayed on the site. |
| Movie and character posters | `public/images/posters/` | `posters.ts` | Each entry becomes a paper poster on the left wall. Needs an entry. |
| Travel photos | `public/images/travel/<country-id>/` | `travel.ts` | Every image in the country's folder appears in its album, automatically. The country must be marked `visited: true`. |
| Visited countries | none | `travel.ts` | `visited: true` highlights the whole country on both globes. |
| Music | `public/images/music/` (covers), `public/audio/` (audio) | `music.ts` | Each entry becomes an album card. Needs an entry. |
| Artwork | `public/artwork/` | `artwork.ts` | Each entry is one artwork in the museum gallery, with its gold plaque. The first artwork with an image also appears on the easel's canvas. |
| Drawer memories | `public/images/drawers/` | `drawers.ts` | Objects appear in the drawer you link them to, in the room and in the tray that opens. Empty drawers show a placeholder. |
| Desk notes | none | `desk.ts` | Clicking a note on the desk shows its text. |
| Project screenshots | `public/images/projects/` | `projects.ts` (`Images:` line) | Files named on a project's `Images:` line appear in its **Visualisations** tab in the laptop workspace. Any image in the folder also shows as a gallery. |
| Education photo | `public/images/education/monash.jpg` | none | Fills the blue glass sheet on the wall instead of the printed degree. |
| Journey photo | `public/images/experience/tcs.jpg` | none | Fills the green glass sheet on the wall instead of the printed map. The journey window itself shows the map. No ID numbers visible. |
| Research figure | `public/images/projects/ieee-figure.png` | none | Replaces the designed paper preview on the wall and in the research view. |
| Education / experience / balcony photos | `public/images/education/`, `…/experience/`, `…/balcony/` | none | Every image appears as a gallery in that panel, automatically. |
| Books and covers | `public/images/books/` | `books.ts` | Each entry is a book in the bookcase; `cover` replaces its designed cover. |
| Social links | none | `social.ts` | GitHub, LinkedIn and Instagram everywhere on the site. |
| Notes, reviews and work enquiries | none | `site.ts` (`boardApi`) | Written by visitors, not by you. Switched off until the service address is filled in. See section 21. |
| Site icon | `public/` | none | `nks-icon.png` and the sizes made from it. |

Supported image formats: `.jpg`, `.jpeg`, `.png`, `.webp`, `.avif`. Keep images under about 1600 px on the long edge and strip location data first (see Privacy).

---

## 1. Replace your profile photograph
1. Save the photo as `public/images/profile/portrait.jpg`. Use a 4:5 portrait shape; other shapes are cropped to fit, never stretched.
2. Reload. No code or content change is needed.

To remove it, delete the file and the placeholder comes back.

## 2. Add or replace the 3D character reference
1. Save it as `public/images/profile/character-ref.jpg`.
2. Describe clothing and personality in `src/content/character.ts` (`text`).

This file is a reference for building the stylised character later. It is deliberately not shown anywhere on the site.

## 3. Change or add a poster
The wall now has four films (Back to the Future, Interstellar, Avengers: Infinity War, The Departed) and two characters (Spider-Man, Percy Jackson).

To swap a picture, replace its file in `public/images/posters/`, keeping the same name. To add a poster:

1. Save it as, for example, `public/images/posters/dune.jpg`. Tall pictures around 800 × 1200 pixels work best.
2. In `src/content/posters.ts`, add an entry to the list:

```ts
export const posters: Poster[] = [
  {
    id: 'dune',
    title: 'Dune',
    type: 'movie',                 // 'movie' | 'series' | 'book' | 'character' | 'other'
    image: '/images/posters/dune.jpg',
    description: 'Optional one-liner.',
    whyItMatters: 'Optional: why it stays with you.',
  },
  // …the remaining entries
];
```

3. Reload. The poster is up on the wall. Clicking it brings it forward with its details.

## 4. Add another movie, series, book or character
Add another entry to the same `posters` list, with a different `id` and its own image. Posters hang in the order they are listed. The posters always pack themselves into one complete block, edge to edge and in different sizes, however many there are. To hang one wide or square, add `shape: 'landscape'` or `shape: 'square'`, and `focus` (0 for the top of the picture, 1 for the bottom) to choose the part that shows. Opening a poster always shows the whole picture. Entries with an empty `title` stay as placeholders; delete them when you no longer want them.

The descriptions are neutral for now. To say why something matters to you, add a `whyItMatters` line to its entry. It appears under "Why it matters" when the poster is opened.

Film and character artwork belongs to its studio or publisher. When you add or swap a picture, note where it came from in `CREDITS.md`. If a rights holder ever asks for one to come down, delete its file and its entry.

## 5. Mark a country as visited
Open `src/content/travel.ts`. Each country is one entry:

```ts
{ id: 'thailand', country: 'Thailand', countryCode: 'TH', visited: true, photos: [], description: 'A line or two about the trip.' },
```

- `countryCode` is the two-letter ISO code (TH, IN, JP, AU, GB, US…). It is how the globe finds the country's borders.
- `id` is lower-case with no spaces. It is also the name of the photo folder.
- To add a new country, copy an entry and change the `id`, `country` and `countryCode`.
- India, Australia and the United Arab Emirates (`uae`) are marked as visited. Thailand is only an example and stays `visited: false`.

## 6. Highlight it on the globe
`visited: true` is all it takes. After reloading, the country's whole land area turns terracotta on the big globe (with its name label) and on the small globe in the room. The legend explains the colours. Countries set to `visited: false` stay plain and never open an album.

## 7. Add photos to that country's album
1. Put the photos in `public/images/travel/thailand/`. Name them in order: `thailand-1.jpg`, `thailand-2.jpg`, … (`-2` sorts before `-10`).
2. Leave `photos: []` empty. Every image in the folder is used automatically.

To choose or reorder photos yourself, list them instead. Then only the listed files are used:
```ts
photos: ['thailand-2.jpg', 'thailand-1.jpg'],
```
Folders for `india`, `australia` and `uae` are already there, waiting for photos. Until a country has some, its album says "Photos coming soon."

Clicking the highlighted country opens the album. Visitors can step through photos, tap one to enlarge it, and return to the globe.

**The opening picture:** `public/images/room/` holds three pictures of the room (`wide`, `tall`, `low`) that show for a moment while the 3D room gets ready. If the room's look changes a lot, such as new posters or furniture, they need taking again from the opening camera position.

## 8. Add a music track
In `src/content/music.ts`, add an entry to the list:

```ts
{
  id: 'example-track',
  title: 'Song title',
  artist: 'Artist',
  album: 'Album name',                         // optional
  albumArt: '/images/music/example-track.jpg', // optional
  spotifyUrl: 'https://open.spotify.com/track/…', // optional
  externalUrl: 'https://…',                    // optional
  audioFile: '/audio/example-track.mp3',       // optional, only audio you have the rights to share
},
```

## 9. Add album artwork
**A song on Spotify:** open `https://open.spotify.com/oembed?url=` followed by the song's link. Copy the last 24 characters of the `thumbnail_url` it shows, and set `albumArt: cover('those 24 characters')`. The official cover then loads from Spotify. `spareArt` is optional: a local picture used if the cover can't be loaded.

**Your own picture:** save a square image as `public/images/music/example-track.jpg` and set `albumArt` to that path.

 The cover shows on the card and on the label of the record on the turntable. Without a cover, the record keeps a plain orange and cream label. The record sleeves in the cabinet under the turntable are only decoration.

## 10. Link a Spotify track or another listening page
- **Spotify:** set `spotifyUrl` to the track, album or playlist link (Share → Copy link). Visitors press play and the song plays through Spotify's official embedded player. It carries on when they go back to the room, until they pause it there with the sound button or in the music window. Spotify only plays full tracks for logged-in listeners; otherwise it plays a preview. The record spins while it plays.
- **Any other page** (YouTube, Apple Music, Bandcamp): set `externalUrl`. A "Listen externally" link opens it in a new tab.
- **Your own audio:** put the file in `public/audio/` and set `audioFile`. This plays in the site's own player: play, pause, next and previous, progress, volume and mute. The record spins and the tonearm swings onto it while it plays. Music never starts by itself.

## 11. Add artwork (the museum gallery)
1. Save the image in `public/artwork/`, for example `public/artwork/monsoon-memories.jpg`. Any shape works; it is never cropped or stretched.
2. In `src/content/artwork.ts`, fill in a placeholder entry (or copy one to add more):

```ts
{
  "id": "monsoon-memories",
  "status": "ready",
  "title": "Monsoon Memories",
  "artist": "Nanda Kishor Sajeev",
  "medium": "Digital illustration",
  "year": "2026",
  "description": "Optional: one or two lines shown under the plaque.",
  "image": "/artwork/monsoon-memories.jpg"
},
```

3. Reload and click the easel. The camera moves to the easel, the room dims, and the gallery opens.
- **The gold plaque** shows the title in italics, the artist in capitals, then "medium · year". Any empty field is simply left off.
- **An entry with an empty `title`** stays a "Work in progress" canvas in the carousel.
- **The order of entries** is the order of the carousel.
- **The easel in the room** shows the first artwork that has an image, whole and never stretched. Until there is one, its canvas stays blank.
- **The frame** is a carved, gilded museum frame (`src/assets/gallery-frame.svg`). It sizes itself to each image's own proportions, so portrait, landscape and square pieces all fit exactly, with nothing cropped or stretched.
- **An entry with no image** hangs as a quiet dark canvas reading "A new piece is waiting to be hung."
- **One artwork** hides the arrows and dots; **no artworks at all** shows a single empty frame.

## 12. Add project screenshots
1. Save them in `public/images/projects/` using the names already on the project's `Images:` line in `src/content/projects.ts` (for the World Cup predictor: `wc26-1.png`, `wc26-2.png`, `wc26-shap.png`).
2. Reload, open the laptop, open the repository and choose **Visualisations**.

To add a new screenshot, add its filename to that `Images:` line. When a project's links or role are ready, replace the `[PLACEHOLDER]` on its `GitHub:`, `Live demo:` or `My role in the team:` line with the real value; the workspace picks them up automatically. If the code is in a private repository, write `GitHub: Private` and it shows as private, without a link.

## 13. The laptop and the glass sheets
- **Drift Desk:** the laptop opens with the projects as star clusters. Choosing one opens its GitHub view, and "GitHub view" shows them all as a list. Each project can have an `Icon:` line, one of `football`, `microphone`, `parking`, `card`, `ship`, `chat`, `heart`, `chart` or `star`, and a `Short name:` line for its label. Without them it gets a star and its full title. New projects find their own place.
- **Laptop:** everything comes from `src/content/projects.ts`. Keep the `Project N:` headings and the `Overview:`, `Problem:`, `Approach:`, `Implementation:`, `Results:`, `Findings:`, `Tech:`, `GitHub:`, `Live demo:` labels. A project's GitHub link is what shows the "Public" badge and the clone command. Projects show in the order they are numbered. For empty "Coming soon" cards at the end, add a last line such as `Projects 8+: Provide two empty slots`.
- **Education:** `src/content/education.ts`. The blue glass sheet uses the first degree's title, university, city and years. While it says `(in progress)` it also shows a bar that fills by today's date.
  - The window shows the marks first and reads them from the text: a line such as `WAM 79 (Distinction)` or `CGPA 9.39/10` becomes the large number, `6 High Distinctions` the count, `High Distinctions in …` the ticked list and `Selected coursework:` the list behind "See more coursework". Separate two facts on one line with a semicolon. Any other line shows as it is written.
  - The bar fills by today's date, from the start month to the end month. When you graduate, take `(in progress)` off the first line and the bar goes away.
- **My Journey:** `src/content/experience.ts`, newest role first. Each role starts with `Role, Company, Place, Mon YYYY – Mon YYYY` and is followed by its bullet lines and a `Tools:` line.
  - The window is a map. Study comes from `education.ts` and work from `experience.ts`, grouped by the place named in each first line. Remote work goes under the place you were living in when it started.
  - `src/content/journey.ts` holds the places. For a new city, add a line with its name, longitude and latitude, for example `{ name: 'Sydney', lon: 151.21, lat: -33.87, label: 'left' }`. `includes` lists other towns that belong to the same place, and `label` is the side of the dot the name sits on. A city that isn't in the list still gets its chapter, only without a dot.
  - The large numbers (such as 5,000+ qualified leads) are read from the text of the role by the list at the bottom of the same file. Change the number in the text and the map follows.
- **Research:** `src/content/research.ts`. Replace `[PLACEHOLDER]` after `Paper title:`, `Plain-English summary:`, and `My contribution:`. The wall preview then shows the real title. Keep each label before the colon exactly as it is: labels can only contain letters, spaces and hyphens, so a label like `Summary (2 sentences):` would be ignored.

---

## 14. Replace the site icon (favicon)
- **The source** is `public/nks-icon.png` (square, 1024×1024). These are made from it and are what browsers use: `public/favicon.ico`, `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png` and `icon-512.png`. `public/site.webmanifest` lists the two large ones for installed apps.
- **To replace it:** save your new square PNG over `public/nks-icon.png` and ask me (or any developer) to regenerate the five sizes, or make them with an online favicon generator and replace the files with the same names.
- **To make browsers drop the cached old icon:** change `?v=nks` to something new (for example `?v=nks2`) in `src/routes/__root.tsx` and `pages/index.html`. Browsers cache icons hard; a private window shows the new one straight away.

## 15. GitHub avatar and social links
- **Social links** live only in `src/content/social.ts`. Change a `url` or `handle` there and the header, the menu, the About panel and the laptop workspace all update. The order of the list is the order on the site.
- **The GitHub avatar** in the laptop workspace is `githubAvatar` in the same file. It points to GitHub's own copy of your profile picture (by your account number), so changing your picture on GitHub updates the site automatically. To use a different image instead, put it in `public/images/profile/` and set `githubAvatar` to that path, for example `'/images/profile/github-avatar.jpg'`. Your website portrait (`public/images/profile/portrait.jpg`) is separate and unaffected.

## 16. Add a book to the bookcase
The bookcase is drawn in 3D. Choosing a book opens it at your notes; long notes run on to a second page with a "Turn the page" button. Each entry in `src/content/books.ts` is one book, in order. Copy an entry, add it to the list and change the text:

```ts
{
  "status": "ready",
  "title": "Thinking, Fast and Slow",
  "author": "Daniel Kahneman",
  "category": "How people think",
  "whyIChoseIt": "Why it made the shelf.",
  "favouriteIdea": "The idea that stayed with me, in a sentence or two.",
  "reflection": "What I took from it.",
  "cover": null,
  "colour": "green",
  "coverStyle": "arches"
},
```

- **Shelves:** each `category` gets its own shelf with a brass label, in the order the categories first appear. A category that outgrows its shelf carries on to the next, and the case grows with it.
- **Notes:** `whyIChoseIt` appears under "Why it's on the shelf", `favouriteIdea` as a quote, and `reflection` under "What stayed with me". Any field you leave empty is left out. Nothing is filled in for you.
- **Look:** `colour` is one of `green`, `tan`, `sage`, `forest`, `terracotta`, `blue`, `cream`, `gold`, `burgundy`. `coverStyle` is one of `frame`, `moon`, `bars`, `arches`, `rise`, `dots`, `waves`. Leave both out and the bookcase picks for you.
- **Placeholder:** a book with an empty `title` stays on the shelf as "still choosing".
- **Spines:** long titles take two lines. Where there is room, the last book on each shelf stands with its cover facing out. A bookcase with more than four shelves scrolls.

## 17. Add a book cover
Books get a designed cover with their title and author, so a picture is optional. To use one, save it (portrait shape, about 600×900, JPG or WebP) in `public/images/books/`, for example `thinking-fast-and-slow.jpg`, and set that book's `"cover"` to `"/images/books/thinking-fast-and-slow.jpg"`. Published covers belong to their publishers, so add a line to `CREDITS.md` if you use one.

## 18. Add memories to the drawers
There are three drawers: the **desk drawer** (`desk`) and the **top** and **bottom drawers** of the little green cabinet by the window (`cabinet-top`, `cabinet-bottom`). Click one in the room to slide it open; a tray shows what's inside.

1. Put a photo of the object in `public/images/drawers/`, for example `first-ticket.jpg`.
2. Add an entry to `drawerObjects` in `src/content/drawers.ts`:

```ts
export const drawerObjects: DrawerObject[] = [
  {
    id: 'first-ticket',
    drawer: 'cabinet-top',               // which drawer it lives in
    title: 'Ticket from my first trip',
    image: '/images/drawers/first-ticket.jpg',
    description: 'One short line.',
    story: 'The longer story, shown when someone taps "Read the story".',
    category: 'Travel',
  },
];
```

- `image`, `description`, `story` and `category` are optional.
- A drawer with nothing in it says "Some memories are still waiting to be placed here." and still opens and closes.
- To rename a drawer, change its `label` or `where` in the `drawers` list. The ids must stay the same.

## 19. Write on the desk notes
The three loose notes on the desk come from `src/content/desk.ts`. Put text in `text` and clicking that note shows it; an empty note says "Nothing written here yet."

## 20. The ball and motion controls
- **Mouse or finger:** press on the ball, drag it, and let go. The faster you move, the harder it's thrown. It bounces off the walls and furniture, loses energy, and rolls to a stop.
- **Phones (tilt and shake):** an "Enable motion controls" button appears on touch devices. Nothing is asked until it's pressed; iPhones then show a permission prompt. Tilting the phone rolls the ball "downhill" and a firm shake gives it a push. "Re-centre" makes the current way you're holding the phone count as level. Pressing the button again turns motion off.
- **Tilting the room (desktop and phones):** press the tilt button (the first button in the room tools, bottom right). While it's on, dragging anywhere, or using the arrow keys, tips the whole room up to about 12°, and the ball rolls toward whichever side has gone down, bouncing off furniture and walls. Dragging right lowers the side that looks right from where you're standing. The camera is frozen while tilting, so the two can't be confused. "Level" puts the room flat again and the ball rolls to a stop; "Done" (or Escape) levels it and gives the camera back. Opening any object also turns tilt off.
- **Rotating the camera never changes gravity.** Only room tilt and phone tilt do.
- **Dragging the ball** slides it around furniture instead of through it.
- **The desk chair** rolls too: press it and drag. It swivels on its castors, coasts to a stop, slides around the furniture and pushes the ball out of its way. It goes back to the desk when the page is reloaded.
- **Adjusting the feel:** the physics settings (bounciness, friction) and the furniture outlines it collides with are in `src/lib/ball-physics.ts`; the sizes and positions of the desk, bookcase, chairs, plant pots, record cabinet, globe table, drawer cabinet and easel are in `src/lib/furniture-shapes.ts`, and how the desk chair rolls is in `src/lib/chair-physics.ts`. How far the room can tilt (`MAX_TILT`) and how fast a drag tips it are in `src/lib/room-tilt.ts`.

## 21. The noticeboard, reviews and work enquiries
Clicking the corkboard opens the noticeboard, which has three parts:

- **Notes:** anyone can pin one, without signing in. A note shows for seven days, then it is taken down and deleted by itself.
- **Reviews:** a name, a message and an optional star rating. Reviews stay up until you remove them.
- **Work with me:** a private message to you. It never appears on the website.

**It is switched off for now.** While `boardApi` in `src/content/site.ts` is empty, the board says "The noticeboard isn't open yet" and shows your social links instead. It opens once the Netlify service is set up and its address is filled in there. The steps are in `BUILD_STATUS.md`.

**Where things are kept.** Notes and reviews are stored by the service in the `netlify/` folder, in Netlify's own storage. An optional email address is only passed on to you and never shown to visitors. The old guestbook and its database table are no longer used by the site.

**Settings live on Netlify, never in this repository** (the repository is public). Under Environment variables:

| Name | What it is |
|---|---|
| `RESEND_API_KEY` | The key from your email provider, Resend. |
| `NOTIFY_EMAIL` | The address that receives the notifications. |
| `OWNER_KEY` | Your private password for removing things. At least 24 characters. |
| `EMAIL_FROM` | Optional. A sender address you have verified with Resend. |

If an email can't be sent, the message is still saved and the email is tried again every hour.

**Removing a note or a review.** Every notification email about one has a "Remove it from the website" link. It asks you to confirm first. Anyone with that link can remove that one message, so avoid forwarding those emails. Visitors have no way to edit or delete anything.

You can also run `npm run noticeboard` on your computer. It asks for your `OWNER_KEY`, lists everything on the board, and removes what you choose.

**Changing the rules.** How long notes stay (`RETENTION_DAYS`) and how long messages can be (`LIMITS`) are in `src/lib/board.ts`.

## The GitHub Pages copy
`.github/workflows/pages.yml` publishes a static copy of the site at `https://nanda777-max.github.io/pixel-perfect-replay-75334/` every time `main` changes, about two minutes after a push. It only runs while the repository is public. GitHub Pages can't save anything itself, so the noticeboard talks to a small separate service on Netlify (section 21). Everything else works the same.

**Search results and link previews.** The description, official address and preview picture come from `src/content/site.ts`. Keep `description` under 160 characters. The picture is `public/og-image.jpg` (1200×630); after a big change to the room, ask for a fresh one. Apps such as WhatsApp and LinkedIn keep old previews for a while.

**"My world, in words"** (the text under the room) is written from `about.ts`, `projects.ts`, `experience.ts`, `education.ts` and `research.ts`. Edit those files and it updates, including the plain version that search engines read.

## Placeholder checklist — text still to supply
- `src/content/about.ts` → `text`: personal one-liner; résumé at `public/files/resume.pdf`.
- `src/content/research.ts` → paper title, two-sentence summary, contribution, figure at `public/images/projects/ieee-figure.png`.
- `src/content/education.ts` → Monash is in progress; never create a fake official certificate.
- `src/content/experience.ts` → no employee ID visible in photos.
- `src/content/projects.ts` → World Cup live URL and screenshots; chatbot team role, GitHub and screenshot; IoT GitHub and photo.
- `src/content/interests.ts`, `notebook.ts`, `milestones.ts`, `easterEggs.ts`, `balcony.ts`, `character.ts` → fill the `[PLACEHOLDER]` lines.
- `src/content/books.ts`, `music.ts`, `posters.ts`, `artwork.ts`, `travel.ts` → see the sections above. Nothing is invented: empty entries stay as placeholders.

## Privacy
Never include phone, plaintext email, home address, visas, IDs, transcripts, unit marks or the government client's name. Refer only to “a UK Government client”. Strip EXIF/GPS before upload by exporting a clean copy or using `exiftool -all= photo.jpg`. Do not upload photos showing a home exterior.

## Still not built
The 3D character and their reactions.
