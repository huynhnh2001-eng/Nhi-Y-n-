// Hình vẽ gốc bằng SVG cho ngọc, vàng, quý tộc và nền thẻ.

const GEM_SHAPES = {
  // Kim cương: giác cắt tròn kiểu brilliant
  w: { base: '#E9EEF6', dark: '#9AA6BA', light: '#FFFFFF', path: 'M8 14 L20 4 L32 14 L20 36 Z', facets: ['M8 14 L32 14', 'M14 14 L20 4 L26 14', 'M14 14 L20 36 L26 14'] },
  // Lam ngọc: giác oval
  u: { base: '#3D7BE0', dark: '#1D4C9E', light: '#9CC2FF', path: 'M20 3 C30 3 36 11 36 20 C36 29 30 37 20 37 C10 37 4 29 4 20 C4 11 10 3 20 3 Z', facets: ['M20 9 C26 9 30 14 30 20 C30 26 26 31 20 31 C14 31 10 26 10 20 C10 14 14 9 20 9 Z'] },
  // Lục bảo: giác chữ nhật bậc thang
  g: { base: '#2FB27A', dark: '#16714A', light: '#8EF0C2', path: 'M11 4 H29 L36 11 V29 L29 36 H11 L4 29 V11 Z', facets: ['M12 11 H28 V29 H12 Z', 'M4 11 L12 11 M36 11 L28 11 M4 29 L12 29 M36 29 L28 29'] },
  // Hồng ngọc: giác tim tròn
  r: { base: '#E0475B', dark: '#97202F', light: '#FFA3AF', path: 'M20 4 L33 10 L36 23 L28 35 H12 L4 23 L7 10 Z', facets: ['M20 4 L20 14 M33 10 L26 17 M36 23 L27 23 M28 35 L23 27 M12 35 L17 27 M4 23 L13 23 M7 10 L14 17', 'M14 17 L20 14 L26 17 L27 23 L23 27 H17 L13 23 Z'] },
  // Hắc ngọc: giác lục giác
  k: { base: '#4A4A58', dark: '#1E1E26', light: '#9A9AB0', path: 'M20 3 L35 11.5 V28.5 L20 37 L5 28.5 V11.5 Z', facets: ['M20 11 L28 15.5 V24.5 L20 29 L12 24.5 V15.5 Z', 'M20 3 L20 11 M35 11.5 L28 15.5 M35 28.5 L28 24.5 M20 37 L20 29 M5 28.5 L12 24.5 M5 11.5 L12 15.5'] },
};

// Ảnh do người dùng cung cấp (tạo bằng AI), nằm trong public/art.
export const gemSrc = (c) => `/art/gem-${c}.png`;
export const cardSrc = (tier, c) => `/art/card-${tier}-${c}.jpg`;
export const nobleSrc = (look) => `/art/noble-${look % 10}.jpg`;

export function Gem({ c, size = 24, style }) {
  if (c === 'o') return <Gold size={size} style={style} />;
  return <img src={gemSrc(c)} alt="" width={size} height={size} draggable={false} style={{ display: 'block', ...style }} />;
}

export function GemSvg({ c, size = 24, style }) {
  const g = GEM_SHAPES[c];
  const id = `gg-${c}`;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" style={style}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={g.light} />
          <stop offset="0.45" stopColor={g.base} />
          <stop offset="1" stopColor={g.dark} />
        </linearGradient>
      </defs>
      <path d={g.path} fill={`url(#${id})`} stroke={g.dark} strokeWidth="1" strokeLinejoin="round" />
      {g.facets.map((d, i) => (
        <path key={i} d={d} fill="none" stroke={g.light} strokeOpacity="0.7" strokeWidth="0.9" strokeLinejoin="round" />
      ))}
      <path d="M13 9 L17 7" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" opacity="0.85" />
    </svg>
  );
}

export function Gold({ size = 24, style }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" style={style}>
      <polygon points="13,3 27,3 37,13 37,27 27,37 13,37 3,27 3,13" fill="#E8B54A" stroke="#8A6A22" strokeWidth="1" />
      <polygon points="16,10 24,10 30,16 30,24 24,30 16,30 10,24 10,16" fill="#F5CF7A" />
      <polygon points="13,3 27,3 24,10 16,10" fill="#FFF1C9" opacity="0.8" />
    </svg>
  );
}

const NOBLE_LOOKS = [
  { bg: '#2E4A7A', skin: '#F1C9A5', hair: '#3B2A20', robe: '#C9A04A' },
  { bg: '#6B2E4A', skin: '#E8B996', hair: '#1E1A1A', robe: '#E0475B' },
  { bg: '#24594A', skin: '#D9A77F', hair: '#6B4A2A', robe: '#2FB27A' },
  { bg: '#4B3B73', skin: '#F3D2B4', hair: '#C9A04A', robe: '#8FB4F5' },
  { bg: '#5A4A2A', skin: '#C98E68', hair: '#2A2A2A', robe: '#E9DFC6' },
];

// Chân dung quý tộc vẽ phẳng: đầu, tóc, vương miện, áo choàng.
export function NobleFace({ look = 0, size = 44 }) {
  return <img src={nobleSrc(look)} alt="" width={size} height={size} draggable={false} style={{ display: 'block', objectFit: 'cover' }} />;
}

export function NobleFaceSvg({ look = 0, size = 44 }) {
  const l = NOBLE_LOOKS[look % NOBLE_LOOKS.length];
  const crownTall = look % 2 === 0;
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" aria-hidden="true">
      <rect width="44" height="44" fill={l.bg} />
      <circle cx="22" cy="44" r="17" fill={l.robe} />
      <path d="M12 44 C14 34 30 34 32 44" fill="#00000022" />
      <circle cx="22" cy="23" r="8.5" fill={l.skin} />
      <path d={look % 3 === 1 ? 'M13 24 C12 13 32 13 31 24 C30 19 14 19 13 24 Z' : 'M13.5 21 C14 14 30 14 30.5 21 C27 17.5 17 17.5 13.5 21 Z'} fill={l.hair} />
      <path d={crownTall ? 'M15 15 L16 8 L19 12 L22 6 L25 12 L28 8 L29 15 Z' : 'M15.5 15 L16.5 10.5 L19.5 13 L22 9.5 L24.5 13 L27.5 10.5 L28.5 15 Z'} fill="#E8B54A" stroke="#8A6A22" strokeWidth="0.6" />
      <circle cx="22" cy={crownTall ? 11 : 12.5} r="1.2" fill="#E0475B" />
    </svg>
  );
}

// Hoạ tiết nền thẻ: một viên ngọc lớn mờ và vài viên nhỏ, theo màu thẻ.
export function CardArt({ c, tier }) {
  if (tier) {
    return <img src={cardSrc(tier, c)} alt="" draggable={false} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.45 }} />;
  }
  return (
    <svg viewBox="0 0 80 110" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.38 }}>
      <g transform="translate(22 34) scale(1.5)"><Facets c={c} /></g>
      <g transform="translate(6 86) scale(0.45)" opacity="0.7"><Facets c={c} /></g>
      <g transform="translate(58 70) scale(0.35)" opacity="0.6"><Facets c={c} /></g>
    </svg>
  );
}

function Facets({ c }) {
  const g = GEM_SHAPES[c];
  return (
    <>
      <path d={g.path} fill={g.light} fillOpacity="0.35" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="1.2" />
      {g.facets.map((d, i) => <path key={i} d={d} fill="none" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="1" />)}
    </>
  );
}

export function BotIcon({ size = 14, color = '#0F1424' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" role="img" aria-label="Máy">
      <rect x="4" y="8" width="16" height="12" rx="3" />
      <line x1="12" y1="4" x2="12" y2="8" />
      <circle cx="9" cy="14" r="1" fill={color} />
      <circle cx="15" cy="14" r="1" fill={color} />
    </svg>
  );
}

export function DiamondOutline({ size = 10 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" role="img" aria-label="ngọc">
      <path d="M6 3h12l4 6-10 12L2 9z" /><path d="M2 9h20M12 21L8 9l4-6 4 6z" />
    </svg>
  );
}
