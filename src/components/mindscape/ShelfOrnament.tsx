// Small things that share the shelves with the books. Decoration only, drawn here.
const Leaf = ({ at, turn, size = 1, dark }: { at: [number, number]; turn: number; size?: number; dark?: boolean }) =>
  <g transform={`translate(${at[0]} ${at[1]}) rotate(${turn}) scale(${size})`}><path d="M0 0C-13-8-15-25 0-40 15-25 13-8 0 0Z" fill={dark ? '#41613f' : '#5d8455'} /><path d="M0-2V-34" stroke="#a9c194" strokeWidth="1.1" opacity=".6" /></g>;

const DRAWINGS = {
  globe: { w: 98, h: 128, art: <>
    <defs><radialGradient id="so-sea" cx=".36" cy=".32" r=".8"><stop stopColor="#a9cbc4" /><stop offset=".55" stopColor="#6d9a95" /><stop offset="1" stopColor="#34544f" /></radialGradient><linearGradient id="so-brass"><stop stopColor="#8d6a2b" /><stop offset=".4" stopColor="#ecd08a" /><stop offset="1" stopColor="#8a6628" /></linearGradient><clipPath id="so-ball"><circle cx="46" cy="52" r="36" /></clipPath></defs>
    <path d="M46 6A46 46 0 1 1 13 84" fill="none" stroke="url(#so-brass)" strokeWidth="4.5" strokeLinecap="round" />
    <circle cx="46" cy="52" r="36" fill="url(#so-sea)" />
    <g clipPath="url(#so-ball)" fill="#e6d9b4" opacity=".92"><path d="M20 24q14-9 26-3l-2 9q8 4 3 10-9 1-10 8-8 3-12-4-8-2-9-9z" /><path d="M40 52q11-5 17 2 6 8-1 14-3 11-9 13-5-7-4-15-6-6-3-14z" /><path d="M62 26q12-3 19 8l1 13q-9 5-13-2-8-2-9-9z" /></g>
    <path d="M46 98v14" stroke="url(#so-brass)" strokeWidth="7" /><path d="M22 124q2-12 24-13 22 1 24 13z" fill="url(#so-brass)" /><rect x="18" y="122" width="56" height="6" rx="2" fill="#6f5220" /></> },
  hourglass: { w: 58, h: 104, art: <>
    <defs><linearGradient id="so-wood"><stop stopColor="#5a2f17" /><stop offset=".45" stopColor="#b57a45" /><stop offset="1" stopColor="#5a2f17" /></linearGradient></defs>
    <path d="M14 14h30c0 24-11 28-11 38s11 14 11 38H14c0-24 11-28 11-38S14 38 14 14z" fill="#f4ecd4" opacity=".28" stroke="#f7efdc" strokeOpacity=".65" strokeWidth="1.4" />
    <path d="M18.5 32h21c-2 9-8 12-9.5 19h-2C26.5 44 20.5 41 18.5 32zM16 90c1-11 8-16 13-17 5 1 12 6 13 17z" fill="#d9a653" /><path d="M29 50v26" stroke="#d9a653" strokeWidth="1.5" />
    <path d="M8 12v80M50 12v80" stroke="url(#so-wood)" strokeWidth="4.5" /><rect x="2" y="4" width="54" height="10" rx="3" fill="url(#so-wood)" /><rect x="2" y="90" width="54" height="14" rx="3" fill="url(#so-wood)" /></> },
  plant: { w: 118, h: 146, art: <>
    <defs><linearGradient id="so-pot"><stop stopColor="#8f4d34" /><stop offset=".4" stopColor="#c98363" /><stop offset="1" stopColor="#7c3f2a" /></linearGradient></defs>
    <Leaf at={[48, 98]} turn={-78} size={1.05} dark /><Leaf at={[70, 98]} turn={76} size={1.05} dark /><Leaf at={[52, 96]} turn={-46} size={1.35} /><Leaf at={[66, 96]} turn={44} size={1.35} /><Leaf at={[56, 94]} turn={-16} size={1.7} dark /><Leaf at={[63, 94]} turn={20} size={1.8} /><Leaf at={[58, 98]} turn={-30} size={1.05} /><Leaf at={[62, 98]} turn={60} size={.9} />
    <path d="M32 98h54l-7 48H39z" fill="url(#so-pot)" /><rect x="28" y="92" width="62" height="12" rx="3" fill="url(#so-pot)" /><path d="M29 104h60" stroke="#5c2c1c" strokeWidth="1.5" opacity=".5" /></> },
  box: { w: 142, h: 104, art: <>
    <defs><linearGradient id="so-lid" x2="0" y2="1"><stop stopColor="#94583a" /><stop offset="1" stopColor="#5c2f1a" /></linearGradient></defs>
    {([[4, 78, 134, 26, '#3f5a46'], [12, 56, 118, 22, '#8a5d3b'], [8, 36, 122, 20, '#2d3a33']] as const).map(([x, y, w, h, c]) => <g key={y}><rect x={x} y={y} width={w} height={h} rx="2.5" fill={c} /><rect x={x} y={y} width={w} height={h * 0.3} rx="2.5" fill="#fff" opacity=".12" /><path d={`M${x + 14} ${y}v${h}M${x + 19} ${y}v${h}M${x + w - 14} ${y}v${h}M${x + w - 19} ${y}v${h}`} stroke="#e3c583" strokeWidth="1.3" opacity=".75" /></g>)}
    <rect x="36" y="2" width="66" height="34" rx="3" fill="url(#so-lid)" /><path d="M36 15h66M46 2v34M92 2v34" stroke="#dfbd74" strokeWidth="2.2" /><rect x="63" y="10" width="12" height="13" rx="2" fill="#ecd08a" /><circle cx="69" cy="17" r="1.8" fill="#4a2a12" /></> },
};
export type Ornament = keyof typeof DRAWINGS;

/** As many ornaments as fit in the space left on a shelf, starting with a different one on each. */
export function ornamentsFor(space: number, shelf: number, most = 2): Ornament[] {
  const all: Ornament[] = ['globe', 'plant', 'box', 'hourglass'];
  const chosen: Ornament[] = [];
  for (let i = 0; i < all.length && chosen.length < most; i++) {
    const o = all[(shelf + i) % all.length]!; const need = DRAWINGS[o].w + 14;
    if (need <= space) { chosen.push(o); space -= need; }
  }
  return chosen;
}

export function ShelfOrnament({ kind }: { kind: Ornament }) {
  const { w, h, art } = DRAWINGS[kind];
  return <svg className="bk-ornament" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>{art}</svg>;
}
