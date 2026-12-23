// All artwork here is original to this project: flat, layered 2D shapes drawn as SVG.
// These are fixed strings written by us. Nothing typed by a user ever goes through them.

const svg = (viewBox, body, extra = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" ${extra} aria-hidden="true" focusable="false">${body}</svg>`;

/* ---------- task pictures (96 x 96) ---------- */

export const ICONS = {
  brush: svg(
    '0 0 96 96',
    `<g transform="rotate(-38 48 48)">
      <rect x="6" y="44" width="60" height="13" rx="6.5" fill="#3B82F6"/>
      <rect x="52" y="44" width="38" height="13" rx="6.5" fill="#1D4ED8"/>
      <rect x="58" y="29" width="28" height="16" rx="4" fill="#FFFFFF"/>
      <path d="M65 32v11M72 32v11M79 32v11" stroke="#BFDBFE" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M60 30c2-9 9-9 12-3 3-6 10-5 12 3z" fill="#34D399"/>
    </g>
    <path d="M22 12l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#FBBF24"/>`,
  ),
  dress: svg(
    '0 0 96 96',
    `<path d="M33 16 14 30l10 15 9-6v39a4 4 0 0 0 4 4h22a4 4 0 0 0 4-4V39l9 6 10-15-19-14c-4 7-26 7-30 0z" fill="#F97316"/>
    <path d="M33 16c4 7 26 7 30 0" fill="none" stroke="#C2410C" stroke-width="4" stroke-linecap="round"/>
    <path d="M48 44l3.5 7.5 8 1-6 5.5 1.500 8-7-4-7 4 1.500-8-6-5.500 8-1z" fill="#FFF7ED"/>`,
  ),
  breakfast: svg(
    '0 0 96 96',
    `<g transform="rotate(24 72 28)">
      <ellipse cx="72" cy="14" rx="7.5" ry="10" fill="#CBD5E1"/>
      <rect x="69.500" y="22" width="5" height="30" rx="2.500" fill="#CBD5E1"/>
    </g>
    <path d="M12 46h72a36 36 0 0 1-72 0z" fill="#38BDF8"/>
    <ellipse cx="48" cy="46" rx="36" ry="8" fill="#FDE68A"/>
    <circle cx="32" cy="44" r="5" fill="#F59E0B"/>
    <circle cx="46" cy="47" r="5" fill="#EF4444"/>
    <circle cx="60" cy="44" r="5" fill="#F59E0B"/>
    <circle cx="39" cy="42" r="3.500" fill="#EF4444"/>
    <circle cx="54" cy="41" r="3.500" fill="#F59E0B"/>
    <rect x="32" y="80" width="32" height="6" rx="3" fill="#0284C7"/>`,
  ),
  bag: svg(
    '0 0 96 96',
    `<path d="M36 22c0-15 24-15 24 0" fill="none" stroke="#B91C1C" stroke-width="6" stroke-linecap="round"/>
    <rect x="20" y="20" width="56" height="64" rx="18" fill="#EF4444"/>
    <rect x="30" y="34" width="36" height="6" rx="3" fill="#B91C1C"/>
    <rect x="30" y="50" width="36" height="24" rx="8" fill="#FCA5A5"/>
    <rect x="44" y="56" width="8" height="9" rx="2.500" fill="#FBBF24"/>`,
  ),
  homework: svg(
    '0 0 96 96',
    `<rect x="14" y="12" width="50" height="70" rx="8" fill="#FFFFFF"/>
    <path d="M22 12h34a8 8 0 0 1 8 8v8H14v-8a8 8 0 0 1 8-8z" fill="#60A5FA"/>
    <path d="M24 42h30M24 54h30M24 66h18" stroke="#CBD5E1" stroke-width="5" stroke-linecap="round"/>
    <g transform="rotate(38 68 54)">
      <rect x="61" y="22" width="14" height="48" rx="2" fill="#FBBF24"/>
      <rect x="61" y="22" width="14" height="9" rx="2" fill="#F87171"/>
      <path d="M61 70h14l-7 13z" fill="#FDE68A"/>
      <path d="M65.500 78h5l-2.500 5z" fill="#374151"/>
    </g>`,
  ),
  read: svg(
    '0 0 96 96',
    `<path d="M48 26c-10-8-24-8-36-4v50c12-4 26-4 36 4z" fill="#FFFFFF"/>
    <path d="M48 26c10-8 24-8 36-4v50c-12-4-26-4-36 4z" fill="#F1F5F9"/>
    <path d="M12 22v50c12-4 26-4 36 4 10-8 24-8 36-4V22" fill="none" stroke="#7C3AED" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="M48 27v48" stroke="#7C3AED" stroke-width="4" stroke-linecap="round"/>
    <path d="M22 36c6-2 12-1 18 2M22 48c6-2 12-1 18 2M22 60c6-2 12-1 18 2M56 38c6-3 12-4 18-2M56 50c6-3 12-4 18-2M56 62c6-3 12-4 18-2" stroke="#C4B5FD" stroke-width="4" stroke-linecap="round" fill="none"/>`,
  ),
  tidy: svg(
    '0 0 96 96',
    `<rect x="22" y="14" width="24" height="24" rx="5" fill="#60A5FA" transform="rotate(-12 34 26)"/>
    <circle cx="62" cy="28" r="14" fill="#F87171"/>
    <path d="M49 24q13 8 26 0" fill="none" stroke="#FECACA" stroke-width="4" stroke-linecap="round"/>
    <path d="M14 44h68l-6 38a4 4 0 0 1-4 3.500H24a4 4 0 0 1-4-3.500z" fill="#F59E0B"/>
    <rect x="9" y="38" width="78" height="13" rx="6.500" fill="#D97706"/>
    <path d="M48 56l3 6.500 7 1-5 5 1.200 7-6.200-3.500-6.200 3.500 1.200-7-5-5 7-1z" fill="#FDE68A"/>`,
  ),
  bath: svg(
    '0 0 96 96',
    `<circle cx="58" cy="30" r="10" fill="#DBEAFE"/>
    <circle cx="73" cy="26" r="7" fill="#BFDBFE"/>
    <circle cx="68" cy="38" r="6" fill="#EFF6FF"/>
    <ellipse cx="30" cy="38" rx="13" ry="9" fill="#FBBF24"/>
    <circle cx="37" cy="27" r="7.500" fill="#FBBF24"/>
    <path d="M43 26l8 2.500-8 3z" fill="#F97316"/>
    <circle cx="38.500" cy="25.500" r="1.600" fill="#1F2937"/>
    <path d="M10 46h76v6a26 26 0 0 1-26 26H36a26 26 0 0 1-26-26z" fill="#FFFFFF"/>
    <rect x="5" y="42" width="86" height="11" rx="5.500" fill="#93C5FD"/>
    <rect x="26" y="75" width="9" height="11" rx="3.500" fill="#60A5FA"/>
    <rect x="61" y="75" width="9" height="11" rx="3.500" fill="#60A5FA"/>`,
  ),
  bed: svg(
    '0 0 96 96',
    `<path d="M72 8a15 15 0 1 0 14 21 12 12 0 0 1-14-21z" fill="#FBBF24"/>
    <path d="M50 14l1.800 4.700 4.700 1.800-4.700 1.800-1.800 4.700-1.800-4.700-4.700-1.800 4.700-1.800z" fill="#FDE68A"/>
    <rect x="12" y="70" width="9" height="14" rx="3.500" fill="#5B21B6"/>
    <rect x="75" y="70" width="9" height="14" rx="3.500" fill="#5B21B6"/>
    <rect x="8" y="32" width="13" height="46" rx="6.500" fill="#7C3AED"/>
    <rect x="8" y="58" width="80" height="18" rx="7" fill="#7C3AED"/>
    <rect x="23" y="44" width="26" height="16" rx="8" fill="#FFFFFF"/>
    <path d="M46 48h32a10 10 0 0 1 10 10v10H46z" fill="#A78BFA"/>`,
  ),
  other: svg(
    '0 0 96 96',
    `<rect x="14" y="14" width="68" height="68" rx="18" fill="#FDE68A"/>
    <path d="M48 24l7 15 16 2-12 11 3 16-14-8-14 8 3-16-12-11 16-2z" fill="#FFC83D" stroke="#D98E04" stroke-width="3.500" stroke-linejoin="round"/>`,
  ),
};

/* ---------- small interface marks (24 x 24, drawn in the current text colour) ---------- */

const line = (d) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/>`;

export const UI = {
  check: svg('0 0 24 24', line('M4.500 12.500l5 5L19.500 7')),
  back: svg('0 0 24 24', line('M14.500 5l-7 7 7 7')),
  chevron: svg('0 0 24 24', line('M9 6l6 6-6 6')),
  off: svg('0 0 24 24', line('M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM6 18 18 6')),
  up: svg('0 0 24 24', line('M5 14.500l7-7 7 7')),
  down: svg('0 0 24 24', line('M5 9.500l7 7 7-7')),
  undo: svg('0 0 24 24', line('M9 7 4.500 11.500 9 16M5 11.500h9a5 5 0 0 1 0 10h-2')),
  clock: svg('0 0 24 24', `<circle cx="12" cy="12" r="8.500" fill="none" stroke="currentColor" stroke-width="2.800"/>${line('M12 7.500V12l3 2')}`),
  play: svg('0 0 24 24', `<path d="M8 5.200v13.600a1 1 0 0 0 1.500.900l11-6.800a1 1 0 0 0 0-1.700l-11-6.800A1 1 0 0 0 8 5.200z" fill="currentColor"/>`),
  lock: svg(
    '0 0 24 24',
    `<rect x="5" y="10.500" width="14" height="10" rx="3" fill="currentColor"/>${line('M8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500')}`,
  ),
  star: svg(
    '0 0 24 24',
    `<path d="M12 2.300l2.900 6.200 6.800.800-5 4.700 1.300 6.700-6-3.300-6 3.300 1.300-6.700-5-4.700 6.800-.800z" fill="#FFC83D" stroke="#D98E04" stroke-width="1.400" stroke-linejoin="round"/>`,
  ),
  plus: svg('0 0 24 24', line('M12 5v14M5 12h14')),
  trash: svg('0 0 24 24', line('M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 12.500h9l1-12.500M10 11v5M14 11v5')),
  erase: svg('0 0 24 24', line('M9 5.500h10.500v13H9L3.500 12zM12 9.500l5 5M17 9.500l-5 5')),
  pencil: svg('0 0 24 24', line('M4.500 19.500l1-4.500L16 4.500l3.500 3.500L9 18.500zM13.500 7l3.500 3.500')),
  camera: svg(
    '0 0 24 24',
    `${line('M4 8.500h3.500L9 6h6l1.500 2.500H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.500a1 1 0 0 1 1-1z')}<circle cx="12" cy="13.500" r="3.200" fill="none" stroke="currentColor" stroke-width="2.800"/>`,
  ),
  mic: svg(
    '0 0 24 24',
    `<rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/>${line('M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3M8.500 21h7')}`,
  ),
  speaker: svg(
    '0 0 24 24',
    `<path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4z" fill="currentColor" stroke="currentColor" stroke-width="1.600" stroke-linejoin="round"/>${line('M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11')}`,
  ),
  stop: svg('0 0 24 24', `<rect x="6" y="6" width="12" height="12" rx="3" fill="currentColor"/>`),
  redo: svg('0 0 24 24', line('M15 7l4.500 4.500L15 16M19 11.500h-9a5 5 0 0 0 0 10h2')),
  save: svg('0 0 24 24', line('M12 4v11M7.500 10.500 12 15l4.500-4.500M5 19.500h14')),
  open: svg('0 0 24 24', line('M12 15V4M7.500 8.500 12 4l4.500 4.500M5 19.500h14')),
  flame: svg(
    '0 0 24 24',
    `<path d="M12 2.500c1 3.500 5.500 5.500 5.500 11a5.500 5.500 0 0 1-11 0c0-2 .800-3.300 2-4.500.300 1.500 1 2.300 2 2.800-.500-3.300.300-6.300 1.500-9.300z" fill="#FF7A59" stroke="#C2410C" stroke-width="1.400" stroke-linejoin="round"/>
    <path d="M12 12.500c.600 1.500 2.300 2.300 2.300 4.200a2.300 2.300 0 0 1-4.600 0c0-1.700 1.500-2.600 2.300-4.200z" fill="#FFC83D"/>`,
  ),
  team: svg(
    '0 0 24 24',
    `<circle cx="8" cy="8" r="3.500" fill="currentColor"/><circle cx="16.500" cy="8.500" r="3" fill="currentColor"/>
    <path d="M2 20c0-4 2.500-6.500 6-6.500s6 2.500 6 6.500z" fill="currentColor"/><path d="M15.500 20c0-2.500-.700-4.500-2-6 .900-.400 1.900-.500 3-.500 3.200 0 5.500 2.300 5.500 6.500z" fill="currentColor"/>`,
  ),
  starOff: svg(
    '0 0 24 24',
    `<path d="M12 2.300l2.900 6.200 6.800.800-5 4.700 1.300 6.700-6-3.300-6 3.300 1.300-6.700-5-4.700 6.800-.800z" fill="#FFFFFF" stroke="currentColor" stroke-width="1.600" stroke-linejoin="round"/>`,
  ),
};

/* ---------- routine marks (48 x 48) ---------- */

export const ROUTINE_ICONS = {
  morning: svg(
    '0 0 48 48',
    `<circle cx="24" cy="24" r="10" fill="#FFC83D"/>
    <path d="M24 4v6M24 38v6M4 24h6M38 24h6M9.900 9.900l4.200 4.200M33.900 33.900l4.200 4.200M9.900 38.100l4.200-4.200M33.900 14.100l4.200-4.200" stroke="#F59E0B" stroke-width="4" stroke-linecap="round"/>`,
  ),
  afterschool: svg(
    '0 0 48 48',
    `<path d="M6 24 24 8l18 16" fill="none" stroke="#B91C1C" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M11 22v17a3 3 0 0 0 3 3h20a3 3 0 0 0 3-3V22L24 11z" fill="#F87171"/>
    <rect x="20" y="29" width="8" height="13" rx="2" fill="#7F1D1D"/>`,
  ),
  bedtime: svg(
    '0 0 48 48',
    `<path d="M30 6a18 18 0 1 0 14 26 15 15 0 0 1-14-26z" fill="#A78BFA"/>
    <path d="M12 8l1.800 4.700 4.700 1.800-4.700 1.800L12 21l-1.800-4.700-4.700-1.800 4.700-1.800z" fill="#FFC83D"/>`,
  ),
  // Any time of the day: a clock face, half day and half night.
  anytime: svg(
    '0 0 48 48',
    `<circle cx="24" cy="24" r="19" fill="#FFC83D"/>
    <path d="M24 5a19 19 0 0 1 0 38z" fill="#7C5CFF"/>
    <circle cx="24" cy="24" r="12.500" fill="#FFFFFF"/>
    <path d="M24 16.500V24l5 3.500" fill="none" stroke="#231A5C" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
  ),
};

/* ---------- theme emblems (64 x 64) ---------- */

const rocketBody = `<g transform="rotate(38 32 32)">
  <path d="M26 44h12l-6 16z" fill="#FBBF24"/>
  <path d="M20 34 10 46h12z" fill="#F87171"/>
  <path d="M44 34l10 12H42z" fill="#F87171"/>
  <path d="M32 4c11 9 14 23 12 40H20C18 27 21 13 32 4z" fill="#FFFFFF" stroke="#4338CA" stroke-width="2.500" stroke-linejoin="round"/>
  <path d="M32 4c5 4 8.500 9 10.500 15h-21C23.500 13 27 8 32 4z" fill="#F87171"/>
  <circle cx="32" cy="28" r="6" fill="#60A5FA" stroke="#4338CA" stroke-width="2.500"/>
</g>`;

const dinoBody = (main, dark, spot, eye) => `<path d="M4 47c7 1 11-3 14-9l7 8c-6 7-15 7-21 1z" fill="${main}"/>
  <rect x="17" y="46" width="8" height="13" rx="3.500" fill="${dark}"/>
  <rect x="31" y="46" width="8" height="13" rx="3.500" fill="${dark}"/>
  <ellipse cx="28" cy="42" rx="16" ry="11" fill="${main}"/>
  <path d="M33 37c2-9 4-16 9-23l9 5c-4 5-5 12-6 21z" fill="${main}"/>
  <ellipse cx="50" cy="14" rx="9.500" ry="6.800" fill="${main}"/>
  <circle cx="52.500" cy="12.500" r="1.800" fill="${eye}"/>
  <circle cx="23" cy="38" r="3" fill="${spot}"/>
  <circle cx="32" cy="43" r="2.500" fill="${spot}"/>`;

const EMBLEM_LION = `<g fill="#B45309">
      <circle cx="32" cy="8" r="8"/><circle cx="49" cy="15" r="8"/><circle cx="56" cy="32" r="8"/><circle cx="49" cy="49" r="8"/>
      <circle cx="32" cy="56" r="8"/><circle cx="15" cy="49" r="8"/><circle cx="8" cy="32" r="8"/><circle cx="15" cy="15" r="8"/>
    </g>
    <circle cx="32" cy="32" r="24" fill="#D97706"/>
    <circle cx="19" cy="19" r="6" fill="#FBBF24"/>
    <circle cx="45" cy="19" r="6" fill="#FBBF24"/>
    <circle cx="32" cy="34" r="17" fill="#FBBF24"/>
    <circle cx="25.500" cy="31" r="2.300" fill="#3B2410"/>
    <circle cx="38.500" cy="31" r="2.300" fill="#3B2410"/>
    <path d="M28.500 37h7l-3.500 4z" fill="#7C2D12"/>
    <path d="M32 41v2.500c-2 3-5 3-6 1M32 43.500c2 3 5 3 6 1" stroke="#7C2D12" stroke-width="1.800" fill="none" stroke-linecap="round"/>`;

export const EMBLEMS = {
  space: svg('0 0 64 64', rocketBody),
  cars: svg(
    '0 0 64 64',
    `<path d="M5 41c0-6 4-9 10-10l8-12c2-3 5-4 8-4h13c4 0 7 2 9 5l5 10c4 1 6 4 6 9v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z" fill="#EF4444"/>
    <path d="M27 21h8v10H20z" fill="#DBEAFE"/>
    <path d="M39 21h5c2 0 3.500 1 4.500 3l3 7H39z" fill="#DBEAFE"/>
    <rect x="55" y="35" width="5" height="5" rx="2" fill="#FDE68A"/>
    <circle cx="20" cy="48" r="8.500" fill="#1F2937"/>
    <circle cx="20" cy="48" r="3.500" fill="#E5E7EB"/>
    <circle cx="46" cy="48" r="8.500" fill="#1F2937"/>
    <circle cx="46" cy="48" r="3.500" fill="#E5E7EB"/>`,
  ),
  dinos: svg('0 0 64 64', dinoBody('#34D399', '#10B981', '#A7F3D0', '#064E3B')),
  animals: svg('0 0 64 64', EMBLEM_LION),
};

/* ---------- surprise stickers (96 x 96), six per theme ---------- */

const scaled = (body) => `<g transform="translate(8 8) scale(1.250)">${body}</g>`;
const face = (x1, x2, y, r = 2.600, fill = '#1F2937') => `<circle cx="${x1}" cy="${y}" r="${r}" fill="${fill}"/><circle cx="${x2}" cy="${y}" r="${r}" fill="${fill}"/>`;

export const STICKERS = {
  /* space */
  rocket: svg('0 0 96 96', scaled(rocketBody)),
  planet: svg(
    '0 0 96 96',
    `<circle cx="48" cy="48" r="26" fill="#FB923C"/>
    <path d="M26 40c8 4 30 4 44-2M24 54c12 5 34 4 46-3" stroke="#FDBA74" stroke-width="5" fill="none" stroke-linecap="round"/>
    <ellipse cx="48" cy="50" rx="42" ry="11" fill="none" stroke="#7C5CFF" stroke-width="6" transform="rotate(-18 48 50)"/>
    <path d="M22 44a26 26 0 0 1 52-4c-10 6-40 9-52 4z" fill="#FB923C"/>
    <path d="M26 40c8 4 30 4 44-2" stroke="#FDBA74" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  ),
  astronaut: svg(
    '0 0 96 96',
    `<rect x="26" y="56" width="44" height="32" rx="14" fill="#E5E7EB"/>
    <rect x="38" y="66" width="20" height="12" rx="4" fill="#60A5FA"/>
    <circle cx="48" cy="38" r="28" fill="#FFFFFF" stroke="#94A3B8" stroke-width="4"/>
    <rect x="28" y="24" width="40" height="28" rx="14" fill="#312E81"/>
    <path d="M36 32c4-3 9-3 13-1" stroke="#A5B4FC" stroke-width="4" fill="none" stroke-linecap="round"/>
    <circle cx="20" cy="38" r="5" fill="#F87171"/><circle cx="76" cy="38" r="5" fill="#F87171"/>`,
  ),
  moon: svg(
    '0 0 96 96',
    `<path d="M58 10a38 38 0 1 0 28 54 32 32 0 0 1-28-54z" fill="#FDE68A" stroke="#D98E04" stroke-width="3.500" stroke-linejoin="round"/>
    <circle cx="34" cy="48" r="6" fill="#FBBF24"/><circle cx="48" cy="68" r="4.500" fill="#FBBF24"/><circle cx="40" cy="30" r="3.500" fill="#FBBF24"/>
    <path d="M72 18l2.500 6.500 6.500 2.500-6.500 2.500L72 36l-2.500-6.500-6.500-2.500 6.500-2.500z" fill="#7C5CFF"/>`,
  ),
  comet: svg(
    '0 0 96 96',
    `<path d="M10 14l44 30-14 14z" fill="#A5B4FC"/><path d="M8 34l36 20-10 12z" fill="#C7D2FE"/><path d="M30 8l32 30-12 10z" fill="#C7D2FE"/>
    <circle cx="62" cy="62" r="22" fill="#FFC83D" stroke="#D98E04" stroke-width="3.500"/>
    <circle cx="56" cy="56" r="5" fill="#FDE68A"/>`,
  ),
  alien: svg(
    '0 0 96 96',
    `<path d="M30 20 22 8M66 20l8-12" stroke="#15803D" stroke-width="5" stroke-linecap="round"/>
    <circle cx="22" cy="8" r="5" fill="#FFC83D"/><circle cx="74" cy="8" r="5" fill="#FFC83D"/>
    <path d="M48 14c22 0 34 16 34 34S68 86 48 86 14 66 14 48s12-34 34-34z" fill="#4ADE80" stroke="#15803D" stroke-width="3.500"/>
    <ellipse cx="34" cy="44" rx="9" ry="12" fill="#FFFFFF"/><ellipse cx="62" cy="44" rx="9" ry="12" fill="#FFFFFF"/>
    ${face(36, 60, 46, 4.500, '#14532D')}
    <path d="M36 66c6 6 18 6 24 0" stroke="#14532D" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  ),

  /* cars */
  racer: svg(
    '0 0 96 96',
    `<path d="M6 60c0-8 6-11 14-12l16-12c3-2 6-3 10-3h14c5 0 9 2 12 6l6 9c7 1 12 5 12 12v4a5 5 0 0 1-5 5H11a5 5 0 0 1-5-5z" fill="#2563EB"/>
    <path d="M38 40h20c3 0 5 1 7 4l4 6H30z" fill="#DBEAFE"/>
    <path d="M10 60h76" stroke="#FFC83D" stroke-width="5"/>
    <circle cx="48" cy="60" r="8" fill="#FFFFFF"/><path d="M45 57h4.500v8M45 65h6" stroke="#1D4ED8" stroke-width="2.500" fill="none" stroke-linecap="round"/>
    <circle cx="26" cy="72" r="11" fill="#1F2937"/><circle cx="26" cy="72" r="4.500" fill="#E5E7EB"/>
    <circle cx="70" cy="72" r="11" fill="#1F2937"/><circle cx="70" cy="72" r="4.500" fill="#E5E7EB"/>`,
  ),
  truck: svg(
    '0 0 96 96',
    `<rect x="6" y="26" width="52" height="40" rx="6" fill="#F59E0B"/>
    <path d="M58 38h16c3 0 5 1 7 4l8 12v10a4 4 0 0 1-4 4H58z" fill="#EF4444"/>
    <path d="M64 44h9l6 10H64z" fill="#DBEAFE"/>
    <path d="M16 36h32M16 46h32M16 56h32" stroke="#D97706" stroke-width="4" stroke-linecap="round"/>
    <circle cx="24" cy="72" r="11" fill="#1F2937"/><circle cx="24" cy="72" r="4.500" fill="#E5E7EB"/>
    <circle cx="70" cy="72" r="11" fill="#1F2937"/><circle cx="70" cy="72" r="4.500" fill="#E5E7EB"/>`,
  ),
  bus: svg(
    '0 0 96 96',
    `<rect x="6" y="22" width="84" height="48" rx="12" fill="#FBBF24"/>
    <rect x="14" y="30" width="16" height="16" rx="4" fill="#DBEAFE"/><rect x="36" y="30" width="16" height="16" rx="4" fill="#DBEAFE"/><rect x="58" y="30" width="24" height="16" rx="4" fill="#DBEAFE"/>
    <path d="M6 54h84" stroke="#B45309" stroke-width="4"/>
    <rect x="80" y="56" width="8" height="6" rx="2" fill="#FFFFFF"/>
    <circle cx="26" cy="72" r="10" fill="#1F2937"/><circle cx="26" cy="72" r="4" fill="#E5E7EB"/>
    <circle cx="68" cy="72" r="10" fill="#1F2937"/><circle cx="68" cy="72" r="4" fill="#E5E7EB"/>`,
  ),
  cone: svg(
    '0 0 96 96',
    `<path d="M42 12h12l20 62H22z" fill="#F97316"/>
    <path d="M36.500 30h23l4 12h-31zM29 54h38l4 12H25z" fill="#FFFFFF"/>
    <rect x="10" y="72" width="76" height="14" rx="6" fill="#C2410C"/>`,
  ),
  flag: svg(
    '0 0 96 96',
    `<rect x="14" y="8" width="7" height="82" rx="3.500" fill="#6B7280"/>
    <path d="M21 14h60v44H21z" fill="#FFFFFF" stroke="#1F2937" stroke-width="3"/>
    <path d="M21 14h15v11H21zM51 14h15v11H51zM36 25h15v11H36zM66 25h15v11H66zM21 36h15v11H21zM51 36h15v11H51zM36 47h15v11H36zM66 47h15v11H66z" fill="#1F2937"/>`,
  ),
  wheel: svg(
    '0 0 96 96',
    `<circle cx="48" cy="48" r="40" fill="#1F2937"/>
    <circle cx="48" cy="48" r="26" fill="#E5E7EB"/>
    <path d="M48 24v48M24 48h48M31 31l34 34M65 31 31 65" stroke="#9CA3AF" stroke-width="5" stroke-linecap="round"/>
    <circle cx="48" cy="48" r="9" fill="#EF4444"/>`,
  ),

  /* dinosaurs */
  rex: svg(
    '0 0 96 96',
    `<path d="M14 86c0-22 6-36 20-42V30c0-12 10-20 24-20h14c8 0 14 6 14 14v8c0 6-4 10-10 10H60v10c8 2 12 8 12 16v18z" fill="#F97316"/>
    <path d="M60 42h26l-4 6h-5l-3-4-3 4h-5l-3-4-3 4z" fill="#FFFFFF"/>
    <circle cx="66" cy="24" r="5" fill="#FFFFFF"/><circle cx="67" cy="24" r="2.500" fill="#1F2937"/>
    <path d="M34 28 26 22l2 10zM34 44l-9-3 4 9zM30 60l-9-1 5 8z" fill="#C2410C"/>
    <path d="M60 60h10M60 68h8" stroke="#C2410C" stroke-width="5" stroke-linecap="round"/>`,
  ),
  egg: svg(
    '0 0 96 96',
    `<path d="M48 8c18 0 30 26 30 46S66 88 48 88 18 74 18 54 30 8 48 8z" fill="#FEF3C7" stroke="#D97706" stroke-width="3.500"/>
    <circle cx="36" cy="40" r="6" fill="#34D399"/><circle cx="60" cy="34" r="4.500" fill="#34D399"/><circle cx="58" cy="62" r="7" fill="#34D399"/><circle cx="36" cy="66" r="4.500" fill="#34D399"/>
    <path d="M18 52l10-6 8 8 10-8 10 8 10-8 12 6" stroke="#D97706" stroke-width="3.500" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`,
  ),
  bronto: svg('0 0 96 96', scaled(dinoBody('#60A5FA', '#3B82F6', '#BFDBFE', '#1E3A8A'))),
  footprint: svg(
    '0 0 96 96',
    `<path d="M48 44c16 0 24 12 24 24S62 88 48 88 24 80 24 68s8-24 24-24z" fill="#15803D"/>
    <path d="M22 44c-6-10-6-22 0-30 8 6 10 18 8 28zM48 36c-8-8-10-20-6-30 10 4 16 16 14 28zM74 44c6-10 6-22 0-30-8 6-10 18-8 28z" fill="#22C55E"/>`,
  ),
  volcano: svg(
    '0 0 96 96',
    `<path d="M34 34h28l28 54H6z" fill="#92400E"/>
    <path d="M34 34h28l6 12c-6 6-8 2-12 6s-6-6-10-2-10 0-16-4z" fill="#EF4444"/>
    <path d="M40 34c-6-10 2-14 0-24 8 4 8 10 8 14 4-6 2-10 6-16 6 10 6 18 2 26z" fill="#FBBF24"/>
    <circle cx="24" cy="18" r="5" fill="#D1D5DB"/><circle cx="74" cy="14" r="7" fill="#D1D5DB"/><circle cx="82" cy="28" r="4" fill="#D1D5DB"/>`,
  ),
  fern: svg(
    '0 0 96 96',
    `<path d="M48 90V20" stroke="#15803D" stroke-width="5" stroke-linecap="round"/>
    <path d="M48 28c-4-10-12-14-22-14 2 10 10 16 22 14zM48 28c4-10 12-14 22-14-2 10-10 16-22 14zM48 46c-6-10-16-14-28-12 4 12 14 16 28 12zM48 46c6-10 16-14 28-12-4 12-14 16-28 12zM48 66c-8-10-18-12-32-8 6 12 18 14 32 8zM48 66c8-10 18-12 32-8-6 12-18 14-32 8z" fill="#22C55E"/>`,
  ),

  /* animals */
  lion: svg('0 0 96 96', scaled(EMBLEM_LION)),
  elephant: svg(
    '0 0 96 96',
    `<ellipse cx="18" cy="42" rx="16" ry="22" fill="#94A3B8"/><ellipse cx="78" cy="42" rx="16" ry="22" fill="#94A3B8"/>
    <ellipse cx="18" cy="42" rx="9" ry="14" fill="#FDA4AF"/><ellipse cx="78" cy="42" rx="9" ry="14" fill="#FDA4AF"/>
    <circle cx="48" cy="40" r="28" fill="#CBD5E1"/>
    <path d="M40 54h16v20c0 8-4 12-10 12-4 0-8-2-8-6h7c2 0 3-1 3-3z" fill="#CBD5E1" stroke="#94A3B8" stroke-width="3" stroke-linejoin="round"/>
    ${face(36, 60, 36, 3.500)}`,
  ),
  penguin: svg(
    '0 0 96 96',
    `<path d="M48 8c18 0 28 16 28 40S66 88 48 88 20 72 20 48 30 8 48 8z" fill="#1F2937"/>
    <path d="M48 26c12 0 18 12 18 28S60 84 48 84 30 70 30 54s6-28 18-28z" fill="#FFFFFF"/>
    ${face(40, 56, 36, 3.500)}
    <path d="M42 44h12l-6 9z" fill="#F59E0B"/>
    <ellipse cx="36" cy="87" rx="9" ry="5" fill="#F59E0B"/><ellipse cx="60" cy="87" rx="9" ry="5" fill="#F59E0B"/>
    <path d="M20 46c-8 6-10 16-8 24 6-4 8-10 9-18zM76 46c8 6 10 16 8 24-6-4-8-10-9-18z" fill="#1F2937"/>`,
  ),
  frog: svg(
    '0 0 96 96',
    `<circle cx="28" cy="28" r="15" fill="#22C55E"/><circle cx="68" cy="28" r="15" fill="#22C55E"/>
    <ellipse cx="48" cy="56" rx="38" ry="30" fill="#22C55E"/>
    <circle cx="28" cy="27" r="9" fill="#FFFFFF"/><circle cx="68" cy="27" r="9" fill="#FFFFFF"/>
    ${face(29, 67, 28, 4.500)}
    <path d="M26 60c10 12 34 12 44 0" stroke="#14532D" stroke-width="4" fill="none" stroke-linecap="round"/>
    <circle cx="22" cy="54" r="5" fill="#86EFAC"/><circle cx="74" cy="54" r="5" fill="#86EFAC"/>`,
  ),
  owl: svg(
    '0 0 96 96',
    `<path d="M18 22 30 8l18 10L66 8l12 14v34c0 18-12 32-30 32S18 74 18 56z" fill="#92400E"/>
    <path d="M32 58c0-10 7-16 16-16s16 6 16 16-7 24-16 24-16-14-16-24z" fill="#FDE68A"/>
    <circle cx="34" cy="38" r="13" fill="#FFFFFF"/><circle cx="62" cy="38" r="13" fill="#FFFFFF"/>
    ${face(35, 61, 38, 5.500)}
    <path d="M43 48h10l-5 9z" fill="#F59E0B"/>
    <path d="M40 64l4 4 4-4 4 4 4-4" stroke="#D97706" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  ),
  fox: svg(
    '0 0 96 96',
    `<path d="M10 10l26 12-18 20zM86 10 60 22l18 20z" fill="#EA580C"/>
    <path d="M18 16l12 8-9 10zM78 16l-12 8 9 10z" fill="#FDBA74"/>
    <path d="M48 16c22 0 36 14 36 32 0 10-8 16-16 22L48 88 28 70c-8-6-16-12-16-22 0-18 14-32 36-32z" fill="#F97316"/>
    <path d="M12 50c10-2 20 4 26 14l10 24-20-18c-8-6-16-12-16-20zM84 50c-10-2-20 4-26 14L48 88l20-18c8-6 16-12 16-20z" fill="#FFFFFF"/>
    ${face(34, 62, 46, 4)}
    <path d="M42 76h12l-6 8z" fill="#1F2937"/>`,
  ),
};

/* ---------- the star buddy on a fun-break card (120 x 120) ---------- */

export const BUDDY = svg(
  '0 0 120 120',
  `<path d="M60 8l15 32 35 4.500-26 24 7 35-31-17.500-31 17.500 7-35-26-24 35-4.500z" fill="#FFC83D" stroke="#D98E04" stroke-width="5" stroke-linejoin="round"/>
  ${face(49, 71, 54, 5, '#3B2410')}
  <path d="M46 68c7 9 21 9 28 0" stroke="#3B2410" stroke-width="5" fill="none" stroke-linecap="round"/>
  <circle cx="40" cy="64" r="5" fill="#FB923C" opacity="0.700"/><circle cx="80" cy="64" r="5" fill="#FB923C" opacity="0.700"/>`,
);

/* ---------- theme backdrops (1200 x 520, pinned to the bottom of the screen) ---------- */

const sparkle = (x, y, s = 1) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0-12l3 9 9 3-9 3-3 9-3-9-9-3 9-3z"/>`;
const cloud = (x, y, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="0" rx="46" ry="22"/><ellipse cx="38" cy="8" rx="38" ry="18"/><ellipse cx="-36" cy="8" rx="34" ry="16"/><ellipse cx="6" cy="-14" rx="28" ry="18"/></g>`;
const scene = (body) => svg('0 0 1200 520', body, 'preserveAspectRatio="xMidYMax slice"');

export const SCENES = {
  space: scene(
    `<g fill="#FFFFFF">${sparkle(120, 80)}${sparkle(470, 60, 0.7)}${sparkle(720, 120, 0.9)}${sparkle(1100, 70, 0.8)}${sparkle(330, 200, 0.6)}${sparkle(820, 300, 0.6)}</g>
    <g fill="#FFD45C">${sparkle(250, 110, 0.8)}${sparkle(640, 220, 1.1)}${sparkle(1000, 40, 0.6)}${sparkle(60, 260, 0.7)}</g>
    <circle cx="200" cy="300" r="50" fill="#8EE3D4"/>
    <circle cx="184" cy="286" r="10" fill="#6FD0BF"/>
    <circle cx="218" cy="314" r="7" fill="#6FD0BF"/>
    <circle cx="590" cy="130" r="20" fill="#FFC2D9"/>
    <g transform="rotate(-16 960 260)">
      <path d="M770 260a190 46 0 0 1 380 0" fill="none" stroke="#B9A3FF" stroke-width="16" stroke-linecap="round"/>
      <circle cx="960" cy="260" r="112" fill="#FFB199"/>
      <path d="M864 204q96 26 192 0" fill="none" stroke="#FF9478" stroke-width="14" stroke-linecap="round"/>
      <path d="M856 300q60 18 130 6" fill="none" stroke="#FF9478" stroke-width="12" stroke-linecap="round"/>
      <path d="M770 260a190 46 0 0 0 380 0" fill="none" stroke="#CDBBFF" stroke-width="16" stroke-linecap="round"/>
    </g>
    <g transform="translate(400 250) scale(1.300)"><g class="bob">${rocketBody}</g></g>
    <path d="M0 440q200-70 420-22t420-10 360-28v140H0z" fill="#CFC4FF"/>
    <path d="M0 482q260-52 560-12t640-22v72H0z" fill="#B9ABFF"/>
    <ellipse cx="180" cy="486" rx="50" ry="11" fill="#A493F5"/>
    <ellipse cx="520" cy="498" rx="34" ry="8" fill="#A493F5"/>
    <ellipse cx="900" cy="488" rx="58" ry="12" fill="#A493F5"/>
    <ellipse cx="700" cy="440" rx="30" ry="7" fill="#BFB1FF"/>`,
  ),
  cars: scene(
    `<circle cx="1050" cy="110" r="84" fill="#FFF3C4"/>
    <circle cx="1050" cy="110" r="54" fill="#FFD45C"/>
    <g fill="#FFFFFF" class="drift">${cloud(220, 110, 1.200)}${cloud(700, 70, 0.900)}</g>
    <g fill="#FFFFFF" class="drift slow">${cloud(480, 190, 0.700)}${cloud(930, 230, 0.800)}</g>
    <g fill="#C3DDF3">
      <rect x="80" y="300" width="50" height="110" rx="6"/><rect x="140" y="270" width="40" height="140" rx="6"/><rect x="190" y="320" width="60" height="90" rx="6"/>
      <rect x="560" y="310" width="46" height="100" rx="6"/><rect x="614" y="280" width="36" height="130" rx="6"/><rect x="660" y="330" width="54" height="80" rx="6"/>
    </g>
    <path d="M0 410q180-80 380-30t400-20 420-10v170H0z" fill="#BDE7A8"/>
    <path d="M0 450q240-60 520-16t680-28v114H0z" fill="#8FD48A"/>
    <path d="M-20 476C200 410 420 506 640 458S1040 392 1220 448V540H-20z" fill="#5E6675"/>
    <path d="M-20 498C200 434 420 528 640 482S1040 416 1220 470" fill="none" stroke="#FFFFFF" stroke-width="8" stroke-dasharray="36 30" stroke-linecap="round"/>
    <g>
      <path d="M150 440l14-40 14 40z" fill="#F97316"/><rect x="142" y="438" width="44" height="8" rx="4" fill="#EA580C"/><path d="M157 420h14l3 9h-20z" fill="#FFFFFF"/>
      <path d="M800 426l14-40 14 40z" fill="#F97316"/><rect x="792" y="424" width="44" height="8" rx="4" fill="#EA580C"/><path d="M807 406h14l3 9h-20z" fill="#FFFFFF"/>
    </g>`,
  ),
  dinos: scene(
    `<circle cx="180" cy="120" r="60" fill="#FFF0B8"/>
    <g fill="#FFFFFF" class="drift slow"><circle cx="840" cy="130" r="26"/><circle cx="872" cy="104" r="20"/><circle cx="812" cy="100" r="16"/><circle cx="858" cy="72" r="13"/></g>
    <path d="M620 440 790 196q20-24 50-24t50 24l170 244z" fill="#C49A7A"/>
    <path d="M790 196q20-24 50-24t50 24l16 34q-12-14-22-2t-20-6-22 8-20-8-18 6z" fill="#FF8A4C"/>
    <path d="M0 420q200-70 430-26t420-4 350-30v160H0z" fill="#B4E3BD"/>
    <g transform="translate(250 318) scale(1.500)">${dinoBody('#8FD3A2', '#7CC592', '#A9DFB7', '#5DAE78')}</g>
    <path d="M0 458q260-56 560-14t640-24v100H0z" fill="#86D39A"/>
    <path d="M0 492q300-40 620-10t580-20v58H0z" fill="#5DBB78"/>
    <g fill="#FFF7E0"><ellipse cx="640" cy="474" rx="16" ry="21"/><ellipse cx="676" cy="480" rx="14" ry="18"/></g>
    <g fill="#F2CF8E"><circle cx="636" cy="468" r="3.500"/><circle cx="646" cy="480" r="3"/><circle cx="676" cy="476" r="3"/></g>
    <g fill="#2F9E5B">
      <path d="M-10 520q20-120 130-170-20 110-130 170z"/><path d="M-10 520q80-90 200-90-70 80-200 90z"/><path d="M-10 520q-6-110 50-200 30 100-50 200z"/>
      <path d="M1210 520q-20-120-130-170 20 110 130 170z"/><path d="M1210 520q-80-90-200-90 70 80 200 90z"/><path d="M1210 520q6-110-50-200-30 100 50 200z"/>
    </g>`,
  ),
  animals: scene(
    `<circle cx="210" cy="150" r="104" fill="#FFEFB8"/>
    <circle cx="210" cy="150" r="68" fill="#FFC83D"/>
    <g fill="none" stroke="#B08D57" stroke-width="4" stroke-linecap="round" class="drift">
      <path d="M520 110q10-10 20 0 10-10 20 0"/><path d="M600 150q8-8 16 0 8-8 16 0"/><path d="M470 170q8-8 16 0 8-8 16 0"/>
    </g>
    <path d="M0 400q220-70 440-24t420-14 340-22v180H0z" fill="#F2D48A"/>
    <path d="M900 446c0-66 10-96 40-128M940 318c-22-22-52-32-84-32M940 318c22-22 62-32 94-26" fill="none" stroke="#8B5E34" stroke-width="14" stroke-linecap="round"/>
    <ellipse cx="850" cy="276" rx="92" ry="26" fill="#6FA14F"/>
    <ellipse cx="1030" cy="270" rx="112" ry="30" fill="#7DB15A"/>
    <ellipse cx="936" cy="246" rx="84" ry="24" fill="#8CC067"/>
    <path d="M0 446q260-54 560-14t640-24v112H0z" fill="#E3B95E"/>
    <g fill="#8DB255"><ellipse cx="330" cy="442" rx="60" ry="22"/><ellipse cx="386" cy="450" rx="44" ry="16"/><ellipse cx="690" cy="438" rx="50" ry="18"/></g>
    <path d="M0 488q300-40 620-10t580-20v62H0z" fill="#A9C45C"/>
    <g fill="none" stroke="#7FA043" stroke-width="5" stroke-linecap="round">
      <path d="M120 486q4-18 0-30M132 488q8-14 14-22M108 488q-6-14-12-20"/><path d="M560 500q4-18 0-30M572 502q8-14 14-22M548 502q-6-14-12-20"/><path d="M1080 480q4-18 0-30M1092 482q8-14 14-22M1068 482q-6-14-12-20"/>
    </g>`,
  ),
};
