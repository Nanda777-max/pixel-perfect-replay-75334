// How the site introduces itself to search engines and link previews (WhatsApp, LinkedIn, X…).
// Both copies of the site read from here: src/routes/index.tsx and the GitHub Pages build.

const url = 'https://nanda777-max.github.io/pixel-perfect-replay-75334/';

export const site = {
  /** The one official address. Search engines treat any other copy as a duplicate of this one. */
  url,
  /**
   * The address of the noticeboard service on Netlify, such as 'https://my-board.netlify.app'.
   * Notes, reviews and work enquiries stay switched off while this is empty. See BUILD_STATUS.md.
   */
  boardApi: '',
  title: 'My Mindscape · Nanda Kishor Sajeev',
  /** Shown under the title in search results. Keep it under 160 characters or it gets cut off. */
  description: 'Nanda Kishor Sajeev, a Monash data science student in Melbourne, from Kerala, who builds machine-learning systems and deploys them as working products.',
  /** Shown when someone shares the link. */
  shareText: 'Explore a little piece of my world: a warm room, machine-learning projects and Kerala monsoon memories.',
  /** public/og-image.jpg: a picture of the room. */
  shareImage: { url: `${url}og-image.jpg`, width: 1200, height: 630, alt: 'A warm 3D room with a wooden desk by a rainy window, a mahogany bookcase, an ochre armchair, leafy plants and a green football-pitch rug.' },
};

type Meta = { name: string; content: string } | { property: string; content: string };

export const siteMeta: Meta[] = [
  { name: 'description', content: site.description },
  { property: 'og:title', content: site.title },
  { property: 'og:description', content: site.shareText },
  { property: 'og:type', content: 'website' },
  { property: 'og:url', content: site.url },
  { property: 'og:image', content: site.shareImage.url },
  { property: 'og:image:width', content: String(site.shareImage.width) },
  { property: 'og:image:height', content: String(site.shareImage.height) },
  { property: 'og:image:alt', content: site.shareImage.alt },
  { name: 'twitter:card', content: 'summary_large_image' },
  { name: 'twitter:image', content: site.shareImage.url },
];
