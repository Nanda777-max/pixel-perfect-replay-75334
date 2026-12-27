// The drawn preview of my paper for the research window. The glass sheets on the wall are in glassArt.ts.
import { parseResearch } from '@/content/parse';

const SERIF = "'Cormorant Garamond', Georgia, serif";
const SANS = "'DM Sans', system-ui, sans-serif";
export const FRAME_ART = { width: 1024, height: 688 };

/** Waits for the site fonts so canvas text uses them (falls back after a short wait). */
export async function fontsReady() {
  if (typeof document === 'undefined' || !document.fonts) return;
  await Promise.race([
    Promise.all([document.fonts.load(`500 40px ${SERIF}`), document.fonts.load(`italic 400 40px ${SERIF}`), document.fonts.load(`500 20px ${SANS}`), document.fonts.load(`600 20px ${SANS}`)]),
    new Promise(r => setTimeout(r, 1500)),
  ]);
}

function canvas(w = FRAME_ART.width, h = FRAME_ART.height) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d')!] as const;
}
/** Shrinks the font until the text fits the width. */
function fitText(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, size: number, font: (s: number) => string) {
  let s = size; g.font = font(s);
  while (g.measureText(text).width > maxWidth && s > 10) { s -= 1; g.font = font(s); }
  g.fillText(text, x, y);
}
function spaced(g: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number) {
  const chars = [...text]; const w = chars.reduce((a, ch) => a + g.measureText(ch).width + spacing, -spacing);
  let cx = x - (g.textAlign === 'center' ? w / 2 : 0); const align = g.textAlign; g.textAlign = 'left';
  for (const ch of chars) { g.fillText(ch, cx, y); cx += g.measureText(ch).width + spacing; }
  g.textAlign = align;
}

/** Framed publication preview: greyed text and a labelled figure area, no invented title or diagram. */
export function drawResearchPreview() {
  const [c, g] = canvas(); const W = c.width, H = c.height;
  const r = parseResearch();
  g.fillStyle = '#e8e3d6'; g.fillRect(0, 0, W, H);
  // Paper page with a slight shadow.
  const px = 150, py = 40, pw = W - 300, ph = H - 80;
  g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(px + 10, py + 12, pw, ph);
  g.fillStyle = '#ffffff'; g.fillRect(px, py, pw, ph);
  g.fillStyle = '#00629b'; g.fillRect(px, py, pw, 70);
  g.fillStyle = '#ffffff'; g.textAlign = 'left'; g.font = `600 26px ${SANS}`; spaced(g, 'IEEE XPLORE', px + 30, py + 45, 4);
  g.textAlign = 'right'; g.font = `500 24px ${SANS}`; g.fillText('WAMS 2024', px + pw - 30, py + 45);
  g.textAlign = 'left'; g.fillStyle = '#1d2a33';
  fitText(g, r.title ?? 'Research paper', px + 40, py + 140, pw - 80, 50, s => `500 ${s}px ${SERIF}`);
  g.fillStyle = '#6a7680'; g.font = `italic 400 28px ${SERIF}`; g.fillText('Co-authored · published in IEEE Xplore', px + 40, py + 185);
  // Greyed body text in two columns and an abstract figure box.
  const line = (x: number, y: number, w: number) => { g.fillStyle = '#d7dce0'; g.fillRect(x, y, w, 10); };
  const colW = (pw - 110) / 2; const left = px + 40, right = left + colW + 30;
  g.fillStyle = '#00629b'; g.font = `600 18px ${SANS}`; g.fillText('ABSTRACT', left, py + 236);
  for (let i = 0; i < 12; i++) line(left, py + 256 + i * 24, colW * (i % 4 === 3 ? 0.7 : 1));
  g.strokeStyle = '#9cb6c8'; g.lineWidth = 3; g.strokeRect(right, py + 222, colW, 170);
  g.strokeStyle = '#00629b'; g.lineWidth = 4; g.beginPath();
  for (let i = 0; i <= 40; i++) { const x = right + 20 + (i / 40) * (colW - 40); const y = py + 330 - Math.sin(i / 6) * 40 * (1 - i / 60); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke();
  for (let i = 0; i < 5; i++) line(right, py + 436 + i * 24, colW * (i === 4 ? 0.5 : 1));
  return c;
}
