/**
 * Cut-paper artwork for the Eyam example. Each export is one piece's SVG, drawn to fill a
 * viewBox the same shape as the piece in the manifest. Swap any of these for an
 * illustrator's layer: { src: 'art/church.webp', alt: '…' }.
 */

// Peak District palette: gritstone, slate, moorland.
const STONE = '#c9b48f', STONE_D = '#a8936e', STONE_L = '#dccaa6', SLATE = '#4e5562', SLATE_D = '#3c424d';
const MOOR = '#7d8c5a', MOOR_D = '#5f6e45', HEATHER = '#8d6a86', SKY = '#cfdde6';
const WOOD = '#6b4226', WOOD_D = '#4e2d19', GLOW = '#f6d77a';

const windows = (xs: number[], y: number, w = 14, hgt = 18, fill = '#3c424d') =>
  xs.map((x) => `<rect x="${x}" y="${y}" width="${w}" height="${hgt}" fill="${fill}"/><rect x="${x + w / 2 - 1}" y="${y}" width="2" height="${hgt}" fill="${STONE_L}"/>`).join('');

// ---------------------------------------------------------------- the village spread

export const villageFlat = `<svg viewBox="0 0 1040 560">
  <rect width="1040" height="560" fill="#b9c48f"/>
  <path d="M0 330 C200 300 380 360 560 330 S880 300 1040 340 L1040 380 C860 344 700 380 540 372 S180 344 0 372 Z" fill="#d8cdb0"/>
  <path d="M500 372 C520 420 470 470 500 560 L560 560 C540 470 590 420 560 372 Z" fill="#d8cdb0"/>
  <g fill="#000" opacity=".1"><ellipse cx="240" cy="182" rx="130" ry="14"/><ellipse cx="740" cy="202" rx="110" ry="12"/><ellipse cx="495" cy="362" rx="115" ry="12"/><ellipse cx="510" cy="112" rx="135" ry="12"/><ellipse cx="875" cy="332" rx="120" ry="10"/><ellipse cx="340" cy="442" rx="40" ry="7"/><ellipse cx="735" cy="452" rx="60" ry="7"/></g>
  <g fill="#a8b57c"><circle cx="120" cy="470" r="3"/><circle cx="180" cy="430" r="2"/><circle cx="820" cy="470" r="3"/><circle cx="920" cy="420" r="2"/><circle cx="700" cy="500" r="2"/></g>
</svg>`;

export const edge = `<svg viewBox="0 0 960 200">
  <rect width="960" height="200" fill="${SKY}"/>
  <g fill="#fbf6ea"><ellipse cx="180" cy="46" rx="60" ry="12"/><ellipse cx="220" cy="38" rx="38" ry="12"/><ellipse cx="700" cy="60" rx="70" ry="11"/></g>
  <path d="M0 120 C120 70 240 90 360 76 S600 50 720 70 S900 60 960 80 V200 H0 Z" fill="${MOOR_D}"/>
  <path d="M0 150 C160 120 300 140 460 120 S760 110 960 130 V200 H0 Z" fill="${MOOR}"/>
  <g fill="${HEATHER}" opacity=".7"><ellipse cx="300" cy="100" rx="60" ry="8"/><ellipse cx="640" cy="80" rx="50" ry="7"/></g>
  <g stroke="#8a7a5a" stroke-width="3" fill="none"><path d="M0 170 Q240 150 480 172 T960 160"/><path d="M200 200 L260 140"/><path d="M720 200 L680 130"/></g>
</svg>`;

export const church = `<svg viewBox="0 0 240 260">
  <rect x="20" y="48" width="70" height="212" fill="${STONE}"/>
  <rect x="20" y="48" width="70" height="8" fill="${STONE_D}"/>
  <g fill="${STONE}"><rect x="18" y="30" width="12" height="22"/><rect x="80" y="30" width="12" height="22"/><rect x="36" y="38" width="10" height="14"/><rect x="64" y="38" width="10" height="14"/></g>
  <path d="M42 120 v-22 a13 13 0 0 1 26 0 v22 z" fill="${SLATE_D}"/>
  <circle cx="55" cy="160" r="12" fill="#e8dcc0"/><path d="M55 160 v-8 M55 160 l6 3" stroke="${SLATE_D}" stroke-width="2"/>
  <rect x="90" y="120" width="140" height="140" fill="${STONE_L}"/>
  <polygon points="84,124 160,74 236,124" fill="${SLATE}"/>
  <g stroke="${SLATE_D}" stroke-width="2"><line x1="104" y1="114" x2="216" y2="114"/><line x1="122" y1="102" x2="198" y2="102"/></g>
  <g fill="#6e7fa0"><path d="M106 200 v-36 a10 10 0 0 1 20 0 v36 z"/><path d="M196 200 v-36 a10 10 0 0 1 20 0 v36 z"/></g>
  <g fill="#e8b04a" opacity=".55"><rect x="110" y="170" width="12" height="8"/><rect x="200" y="170" width="12" height="8"/></g>
  <g class="door-leaf"><path d="M146 260 v-44 a15 15 0 0 1 30 0 v44 z" fill="${WOOD}"/><line x1="161" y1="204" x2="161" y2="260" stroke="${WOOD_D}" stroke-width="2"/></g>
  <path d="M140 216 a21 21 0 0 1 42 0" fill="none" stroke="${STONE_D}" stroke-width="5"/>
</svg>`;

export const institute = `<svg viewBox="0 0 200 190">
  <rect x="14" y="44" width="172" height="146" fill="${STONE}"/>
  <polygon points="6,48 100,6 194,48" fill="${SLATE}"/>
  <rect x="40" y="56" width="120" height="20" fill="#f4efe6"/>
  <text x="100" y="70" text-anchor="middle" font-family="Georgia,serif" font-size="9.5" letter-spacing=".8" fill="${SLATE_D}">MECHANICS INSTITUTE</text>
  ${windows([30, 62, 124, 156], 90, 14, 22)}
  <g class="door-leaf"><path d="M86 190 v-48 a14 14 0 0 1 28 0 v48 z" fill="#2f4a6b"/></g>
  <rect x="80" y="134" width="40" height="6" fill="${STONE_D}"/>
  ${windows([30, 156], 150, 14, 22)}
  <rect x="164" y="18" width="14" height="26" fill="${STONE_D}"/>
</svg>`;

export const minersArms = `<svg viewBox="0 0 210 170">
  <rect x="10" y="52" width="190" height="118" fill="${STONE_L}"/>
  <polygon points="2,56 105,14 208,56" fill="${SLATE}"/>
  <rect x="26" y="20" width="16" height="30" fill="${STONE_D}"/><rect x="170" y="20" width="16" height="30" fill="${STONE_D}"/>
  ${windows([24, 52, 150, 176], 70, 16, 20, '#e2b75a')}
  ${windows([24, 52, 150, 176], 116, 16, 22, '#e2b75a')}
  <g class="door-leaf"><path d="M92 170 v-42 a13 13 0 0 1 26 0 v42 z" fill="#1f3b2e"/></g>
  <rect x="84" y="62" width="42" height="12" fill="#1f3b2e"/>
  <text x="105" y="71" text-anchor="middle" font-family="Georgia,serif" font-size="7" fill="#f4e6b8" letter-spacing=".5">MINERS ARMS</text>
  <line x1="132" y1="92" x2="148" y2="92" stroke="${WOOD_D}" stroke-width="3"/>
  <rect x="136" y="94" width="20" height="24" rx="2" fill="#1f3b2e"/>
  <path d="M140 112 l12 -12 M152 112 l-12 -12" stroke="${GLOW}" stroke-width="2"/>
</svg>`;

export const cottages = `<svg viewBox="0 0 230 130">
  <rect x="6" y="46" width="218" height="84" fill="${STONE}"/>
  <polygon points="0,50 0,30 230,30 230,50" fill="${SLATE}"/>
  <g fill="${STONE_D}"><rect x="40" y="12" width="12" height="20"/><rect x="112" y="12" width="12" height="20"/><rect x="184" y="12" width="12" height="20"/></g>
  <g stroke="${STONE_D}" stroke-width="2"><line x1="80" y1="46" x2="80" y2="130"/><line x1="152" y1="46" x2="152" y2="130"/></g>
  ${windows([16, 50, 90, 124, 162, 196], 60, 14, 16)}
  <g fill="${WOOD}"><rect x="30" y="96" width="18" height="34"/><rect x="104" y="96" width="18" height="34"/><rect x="176" y="96" width="18" height="34"/></g>
  <g fill="#3d5a80"><rect x="56" y="104" width="16" height="6" rx="1"/><rect x="128" y="104" width="16" height="6" rx="1"/><rect x="200" y="104" width="16" height="6" rx="1"/></g>
</svg>`;

export const tree = `<svg viewBox="0 0 110 170">
  <rect x="48" y="100" width="14" height="70" fill="${WOOD}"/>
  <circle cx="55" cy="62" r="46" fill="#5f7d4f"/><circle cx="30" cy="84" r="28" fill="#6f8f5c"/><circle cx="82" cy="80" r="30" fill="#55724a"/><circle cx="56" cy="40" r="30" fill="#6f8f5c"/>
</svg>`;

export const crier = `<svg viewBox="0 0 80 150">
  <ellipse cx="40" cy="146" rx="20" ry="4" fill="#000" opacity=".15"/>
  <rect x="30" y="112" width="8" height="34" fill="#2a2530"/><rect x="42" y="112" width="8" height="34" fill="#2a2530"/>
  <path d="M24 60 h32 l6 60 h-44 z" fill="#b5352c"/>
  <path d="M24 60 h32 l-4 14 h-24 z" fill="#e8b04a"/>
  <circle cx="40" cy="44" r="14" fill="#e9c6a5"/>
  <path d="M18 38 L40 22 L62 38 Q40 30 18 38 Z" fill="#2a2530"/>
  <path d="M56 70 l16 -18" stroke="#b5352c" stroke-width="8" stroke-linecap="round"/>
  <path d="M68 50 l10 6 l-4 8 l-12 -4 z" fill="${GLOW}"/>
  <rect x="20" y="80" width="18" height="24" fill="#f4efe6" transform="rotate(-8 29 92)"/>
</svg>`;

export const noticeboard = `<svg viewBox="0 0 110 120">
  <rect x="14" y="60" width="8" height="60" fill="${WOOD_D}"/><rect x="88" y="60" width="8" height="60" fill="${WOOD_D}"/>
  <rect x="4" y="4" width="102" height="74" rx="4" fill="${WOOD}"/>
  <polygon points="0,10 55,-4 110,10 110,16 55,2 0,16" fill="${WOOD_D}"/>
  <rect x="12" y="16" width="40" height="52" fill="#f4efe6" transform="rotate(-3 32 42)"/>
  <rect x="58" y="18" width="40" height="30" fill="#f2d24e" transform="rotate(4 78 33)"/>
  <rect x="60" y="52" width="36" height="18" fill="#f4efe6"/>
  <g stroke="#2a2530" stroke-width="2"><line x1="18" y1="26" x2="46" y2="24"/><line x1="18" y1="34" x2="44" y2="32"/><line x1="18" y1="42" x2="46" y2="40"/><line x1="64" y1="28" x2="92" y2="30"/></g>
  <text x="78" y="44" text-anchor="middle" font-family="Impact,Anton,sans-serif" font-size="9" fill="#b5352c">NEWS</text>
</svg>`;

export const wall = `<svg viewBox="0 0 1000 50">
  <path d="M0 50 V18 Q20 10 40 16 T80 14 T120 18 T160 12 T200 16 T240 14 T280 18 T320 12 T360 16 T400 14 T440 18 T480 12 T520 16 T560 14 T600 18 T640 12 T680 16 T720 14 T760 18 T800 12 T840 16 T880 14 T920 18 T960 12 T1000 16 V50 Z" fill="${STONE_D}"/>
  <g fill="${STONE}"><rect x="10" y="24" width="36" height="10" rx="4"/><rect x="60" y="30" width="44" height="10" rx="4"/><rect x="130" y="22" width="40" height="10" rx="4"/><rect x="200" y="32" width="50" height="10" rx="4"/><rect x="290" y="24" width="38" height="10" rx="4"/><rect x="360" y="30" width="44" height="10" rx="4"/><rect x="440" y="22" width="30" height="10" rx="4"/><rect x="590" y="30" width="44" height="10" rx="4"/><rect x="660" y="22" width="40" height="10" rx="4"/><rect x="730" y="32" width="50" height="10" rx="4"/><rect x="810" y="24" width="38" height="10" rx="4"/><rect x="880" y="30" width="44" height="10" rx="4"/><rect x="950" y="22" width="40" height="10" rx="4"/></g>
  <rect x="470" y="0" width="100" height="50" fill="none"/>
</svg>`;

// ---------------------------------------------------------------- beyond the boundary

export const boundaryFlat = `<svg viewBox="0 0 1040 560">
  <rect width="1040" height="560" fill="#9fae74"/>
  <g fill="${HEATHER}" opacity=".35"><ellipse cx="200" cy="200" rx="140" ry="40"/><ellipse cx="820" cy="260" rx="160" ry="44"/><ellipse cx="520" cy="470" rx="200" ry="40"/></g>
  <path d="M0 380 Q260 340 520 372 T1040 350" fill="none" stroke="#8a7a5a" stroke-width="10" stroke-dasharray="2 14" stroke-linecap="round"/>
  <g fill="#000" opacity=".1"><ellipse cx="330" cy="302" rx="80" ry="10"/><ellipse cx="740" cy="352" rx="50" ry="8"/></g>
</svg>`;

export const moorBack = `<svg viewBox="0 0 960 200">
  <rect width="960" height="200" fill="#d9e3ea"/>
  <path d="M0 110 C160 60 320 100 480 70 S800 60 960 90 V200 H0 Z" fill="${MOOR_D}"/>
  <path d="M0 150 C200 120 400 150 600 124 S860 120 960 140 V200 H0 Z" fill="${MOOR}"/>
  <g fill="${STONE}"><rect x="140" y="96" width="30" height="16"/><polygon points="136,98 155,86 174,98" fill="${SLATE}"/></g>
  <g fill="#fff"><ellipse cx="620" cy="130" rx="8" ry="5"/><ellipse cx="660" cy="138" rx="8" ry="5"/></g>
</svg>`;

export const well = `<svg viewBox="0 0 160 110">
  <path d="M0 110 Q80 70 160 110 Z" fill="${MOOR_D}"/>
  <rect x="20" y="50" width="120" height="44" rx="6" fill="${STONE}"/>
  <rect x="34" y="40" width="92" height="16" rx="4" fill="${STONE_D}"/>
  <ellipse cx="80" cy="48" rx="40" ry="6" fill="#4f6d86"/>
  <g stroke="${STONE_D}" stroke-width="2"><line x1="20" y1="72" x2="140" y2="72"/><line x1="60" y1="56" x2="60" y2="72"/><line x1="100" y1="56" x2="100" y2="72"/><line x1="80" y1="72" x2="80" y2="94"/></g>
</svg>`;

export const boundaryStone = `<svg viewBox="0 0 90 110">
  <path d="M10 110 L16 30 Q45 6 74 30 L80 110 Z" fill="${STONE_D}"/>
  <path d="M18 108 L22 34 Q45 14 68 34 L72 108 Z" fill="${STONE}"/>
  <g fill="${SLATE_D}"><circle cx="34" cy="52" r="4"/><circle cx="56" cy="50" r="4"/><circle cx="40" cy="70" r="4"/><circle cx="54" cy="72" r="4"/><circle cx="46" cy="88" r="4"/></g>
</svg>`;

export const sheep = `<svg viewBox="0 0 90 60">
  <ellipse cx="44" cy="30" rx="28" ry="18" fill="#f4efe6"/><circle cx="24" cy="22" r="9" fill="#f4efe6"/><circle cx="62" cy="22" r="10" fill="#f4efe6"/>
  <ellipse cx="74" cy="28" rx="9" ry="7" fill="#2a2530"/>
  <g stroke="#2a2530" stroke-width="4"><line x1="30" y1="44" x2="30" y2="58"/><line x1="56" y1="44" x2="56" y2="58"/></g>
</svg>`;

// ---------------------------------------------------------------- interiors

const interiorWall = (inner: string, base = STONE_L) => `<svg viewBox="0 0 900 230">
  <rect width="900" height="230" fill="${base}"/>
  <g stroke="${STONE}" stroke-width="2" opacity=".7"><line x1="0" y1="40" x2="900" y2="40"/><line x1="0" y1="80" x2="900" y2="80"/><line x1="0" y1="120" x2="900" y2="120"/><line x1="0" y1="160" x2="900" y2="160"/><line x1="0" y1="200" x2="900" y2="200"/></g>
  ${inner}
</svg>`;

export const nave = interiorWall(`
  <path d="M370 210 V80 a80 80 0 0 1 160 0 V210 Z" fill="${STONE_D}"/>
  <path d="M382 204 V84 a68 68 0 0 1 136 0 V204 Z" fill="#2f4a6b"/>
  <g opacity=".95"><rect x="382" y="96" width="44" height="54" fill="#b5352c"/><rect x="428" y="70" width="44" height="80" fill="#e8b04a"/><rect x="474" y="96" width="44" height="54" fill="#3d7a63"/><rect x="382" y="152" width="44" height="52" fill="#6e7fa0"/><rect x="428" y="152" width="44" height="52" fill="#8d6a86"/><rect x="474" y="152" width="44" height="52" fill="#b5352c"/></g>
  <g stroke="${STONE_D}" stroke-width="4"><line x1="427" y1="70" x2="427" y2="204"/><line x1="473" y1="70" x2="473" y2="204"/><line x1="382" y1="151" x2="518" y2="151"/></g>
  <g fill="#e9c6a5"><circle cx="450" cy="104" r="8"/></g>
  <rect x="330" y="206" width="240" height="24" fill="#5e3720"/>
  <g fill="${STONE_D}"><path d="M60 230 V60 a40 40 0 0 1 80 0 V230 Z" opacity=".5"/><path d="M760 230 V60 a40 40 0 0 1 80 0 V230 Z" opacity=".5"/></g>
  <g fill="#f4efe6"><rect x="200" y="60" width="90" height="60" rx="3"/><rect x="610" y="60" width="90" height="60" rx="3"/></g>
  <g stroke="${SLATE_D}" stroke-width="2"><line x1="212" y1="76" x2="278" y2="76"/><line x1="212" y1="88" x2="270" y2="88"/><line x1="212" y1="100" x2="276" y2="100"/><line x1="622" y1="76" x2="688" y2="76"/><line x1="622" y1="88" x2="680" y2="88"/></g>`);

export const pews = `<svg viewBox="0 0 820 120">
  ${[0, 1, 2, 3].map((i) => `<g transform="translate(${i * 110} 0)"><rect x="0" y="40" width="90" height="16" fill="${WOOD}"/><rect x="0" y="10" width="10" height="110" fill="${WOOD_D}"/><rect x="80" y="10" width="10" height="110" fill="${WOOD_D}"/><rect x="10" y="64" width="70" height="10" fill="${WOOD}"/></g>`).join('')}
  ${[0, 1, 2, 3].map((i) => `<g transform="translate(${420 + i * 110} 0)"><rect x="0" y="40" width="90" height="16" fill="${WOOD}"/><rect x="0" y="10" width="10" height="110" fill="${WOOD_D}"/><rect x="80" y="10" width="10" height="110" fill="${WOOD_D}"/><rect x="10" y="64" width="70" height="10" fill="${WOOD}"/></g>`).join('')}
</svg>`;

export const font = `<svg viewBox="0 0 110 120">
  <rect x="20" y="20" width="70" height="44" rx="6" fill="${STONE}"/>
  <rect x="14" y="12" width="82" height="14" rx="4" fill="${STONE_D}"/>
  <g stroke="${STONE_D}" stroke-width="3" fill="none"><path d="M30 36 q10 14 20 0 q10 14 20 0 q10 14 20 0"/></g>
  <rect x="44" y="64" width="22" height="40" fill="${STONE_D}"/>
  <rect x="30" y="104" width="50" height="14" rx="3" fill="${STONE}"/>
</svg>`;

export const churchDoor = `<svg viewBox="0 0 110 200">
  <path d="M0 200 V50 a55 55 0 0 1 110 0 V200 Z" fill="${STONE_D}"/>
  <path d="M14 200 V56 a41 41 0 0 1 82 0 V200 Z" fill="#f2c48d"/>
  <path d="M14 200 V56 a41 41 0 0 1 20 -35 V200 Z" fill="${WOOD}"/>
  <path d="M30 200 Q55 180 96 200 Z" fill="${MOOR}"/>
</svg>`;

export const pubWall = interiorWall(`
  <rect x="60" y="20" width="900" height="16" fill="${WOOD_D}"/>
  <g fill="${WOOD_D}"><rect x="0" y="20" width="900" height="12"/><rect x="200" y="20" width="14" height="210"/><rect x="680" y="20" width="14" height="210"/></g>
  <rect x="330" y="60" width="240" height="170" fill="${STONE}"/>
  <rect x="300" y="50" width="300" height="20" fill="${WOOD}"/>
  <path d="M380 230 V150 a70 70 0 0 1 140 0 V230 Z" fill="#2a1d17"/>
  <g class="flicker"><path d="M420 228 C410 196 436 186 432 160 C452 178 466 194 460 228 Z" fill="#e8743b"/><path d="M436 228 C432 206 448 200 446 184 C458 200 464 212 458 228 Z" fill="${GLOW}"/></g>
  <rect x="404" y="82" width="92" height="40" fill="${STONE_L}" stroke="${STONE_D}" stroke-width="3"/>
  <text x="450" y="100" text-anchor="middle" font-family="Georgia,serif" font-size="12" fill="${SLATE_D}">1630</text>
  <g stroke="${SLATE_D}" stroke-width="2" fill="none"><line x1="450" y1="104" x2="450" y2="118"/><line x1="432" y1="108" x2="468" y2="108"/><path d="M426 108 l-4 8 h12 z"/><path d="M474 108 l-4 8 h12 z"/></g>
  ${windows([80, 112], 70, 22, 36, '#9fb7c9')}
  ${windows([760, 792], 70, 22, 36, '#9fb7c9')}`);

// A chalkboard sign on a bar front, linking to the pub's game: its hotspot covers (x, y, 200, 50).
const playSign = (x: number, y: number) => `<g transform="translate(${x} ${y})">
  <rect width="200" height="50" rx="4" fill="#2b2a26" stroke="#c9a46a" stroke-width="4"/>
  <text x="100" y="33" text-anchor="middle" font-family="Georgia,serif" font-size="22" font-style="italic" fill="#f4efe6">Play the game</text>
</g>`;

export const bar = `<svg viewBox="0 0 420 140">
  <rect x="0" y="40" width="420" height="100" fill="${WOOD}"/>
  <rect x="-4" y="32" width="428" height="12" fill="${WOOD_D}"/>
  <g stroke="${WOOD_D}" stroke-width="3"><line x1="70" y1="54" x2="70" y2="140"/><line x1="140" y1="54" x2="140" y2="140"/><line x1="210" y1="54" x2="210" y2="140"/><line x1="280" y1="54" x2="280" y2="140"/><line x1="350" y1="54" x2="350" y2="140"/></g>
  <g fill="#f4efe6"><rect x="120" y="0" width="8" height="34"/><rect x="150" y="6" width="8" height="28"/><rect x="180" y="0" width="8" height="34"/></g>
  <g fill="#b5352c"><rect x="116" y="0" width="16" height="8" rx="2"/><rect x="146" y="6" width="16" height="8" rx="2"/></g>
  <g fill="#e2b75a" opacity=".9"><rect x="270" y="14" width="14" height="20" rx="2"/><rect x="292" y="14" width="14" height="20" rx="2"/></g>
  ${playSign(110, 66)}
</svg>`;

export const settle = `<svg viewBox="0 0 200 130">
  <rect x="0" y="0" width="14" height="130" fill="${WOOD_D}"/><rect x="186" y="40" width="14" height="90" fill="${WOOD_D}"/>
  <rect x="0" y="0" width="200" height="12" fill="${WOOD}"/>
  <rect x="14" y="12" width="172" height="60" fill="${WOOD}"/>
  <rect x="0" y="72" width="200" height="14" fill="${WOOD_D}"/>
  <rect x="30" y="56" width="60" height="18" rx="6" fill="#b5352c"/>
</svg>`;

export const pubDoor = churchDoor;

export const hallWall = interiorWall(`
  <rect x="40" y="30" width="250" height="190" fill="${WOOD}"/>
  ${[0, 1, 2, 3].map((r) => `<rect x="48" y="${40 + r * 46}" width="234" height="6" fill="${WOOD_D}"/>` + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((b) => `<rect x="${52 + b * 16}" y="${12 + r * 46 + 34 - (b % 3) * 4}" width="12" height="${28 + (b % 3) * 4}" fill="${['#b5352c', '#3d5a80', '#6a8f6b', '#e8b04a', '#8d6a86'][(b + r) % 5]}"/>`).join('')).join('')}
  <rect x="360" y="40" width="200" height="170" fill="#8a2d2a"/>
  <path d="M360 40 h200 v24 q-50 14 -100 0 q-50 14 -100 0 z" fill="#6e2220"/>
  <rect x="350" y="200" width="220" height="30" fill="${WOOD}"/>
  <rect x="640" y="50" width="200" height="140" rx="4" fill="#9a7b52"/>
  <g fill="#f4efe6"><rect x="656" y="66" width="70" height="54" transform="rotate(-3 691 93)"/><rect x="742" y="70" width="80" height="44"/><rect x="664" y="134" width="60" height="44"/></g>
  <rect x="740" y="124" width="84" height="54" fill="#f2d24e" transform="rotate(3 782 151)"/>
  <g stroke="#2a2530" stroke-width="2"><line x1="664" y1="80" x2="716" y2="78"/><line x1="664" y1="92" x2="712" y2="90"/><line x1="750" y1="84" x2="812" y2="84"/><line x1="750" y1="140" x2="812" y2="142"/></g>`);

export const chairs = `<svg viewBox="0 0 700 90">
  ${[0, 1, 2, 3, 4, 5, 6].map((i) => `<g transform="translate(${i * 100} 0)"><rect x="10" y="0" width="56" height="36" rx="4" fill="#3d5a80"/><rect x="6" y="40" width="64" height="12" rx="3" fill="#2f4a6b"/><rect x="10" y="52" width="6" height="38" fill="${SLATE_D}"/><rect x="60" y="52" width="6" height="38" fill="${SLATE_D}"/></g>`).join('')}
</svg>`;

export const hallDoor = churchDoor;

// ---------------------------------------------------------------- shared helpers for the street pages

const BLUE = '#1f3b78', BLUE_L = '#2f56a8', TEAL = '#5cc6c0', GRAVE = '#9a9c94', GRAVE_D = '#7b7d76';

/** A coursed gritstone wall with coping stones, like the churchyard wall on Church Street. */
const coursedWall = (w: number, h: number) => {
  const rows = 4, rowH = (h - 14) / rows;
  const blocks: string[] = [];
  for (let r = 0; r < rows; r++) {
    let x = r % 2 ? -18 : 0;
    let i = 0;
    while (x < w) {
      const bw = 34 + ((r * 7 + i * 13) % 4) * 6;
      const tone = ['#8f8468', '#9c916f', '#857a5e', '#a39874'][(r + i) % 4];
      blocks.push(`<rect x="${x + 1}" y="${(14 + r * rowH + 1).toFixed(1)}" width="${bw - 2}" height="${(rowH - 2).toFixed(1)}" rx="2" fill="${tone}"/>`);
      x += bw;
      i++;
    }
  }
  const coping = Array.from({ length: Math.ceil(w / 70) }, (_, i) => `<rect x="${i * 70 + 1}" y="0" width="68" height="14" rx="3" fill="#9e9575"/>`).join('');
  return `<svg viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#6f6650"/>${blocks.join('')}${coping}</svg>`;
};

const conifer = (w: number, h: number, fill = '#3b5a34', dark = '#2c4528') => `<svg viewBox="0 0 ${w} ${h}">
  <rect x="${w / 2 - 6}" y="${h - 40}" width="12" height="40" fill="${WOOD_D}"/>
  <path d="M${w / 2} 0 C${w * 0.62} ${h * 0.2} ${w * 0.9} ${h * 0.55} ${w} ${h - 34} L0 ${h - 34} C${w * 0.1} ${h * 0.55} ${w * 0.38} ${h * 0.2} ${w / 2} 0 Z" fill="${fill}"/>
  <path d="M${w / 2} 0 C${w * 0.56} ${h * 0.3} ${w * 0.7} ${h * 0.6} ${w * 0.8} ${h - 34} L${w / 2} ${h - 34} Z" fill="${dark}"/>
</svg>`;

// ---------------------------------------------------------------- St Lawrence's churchyard

export const churchyardFlat = `<svg viewBox="0 0 1040 560">
  <rect width="1040" height="560" fill="#9fc070"/>
  <path d="M520 560 C510 470 540 380 520 300 L570 300 C590 380 560 470 580 560 Z" fill="#8a8a86"/>
  <g fill="#000" opacity=".1"><ellipse cx="530" cy="182" rx="230" ry="16"/><ellipse cx="140" cy="202" rx="100" ry="12"/><ellipse cx="620" cy="232" rx="60" ry="8"/><ellipse cx="830" cy="262" rx="30" ry="6"/></g>
  <g fill="#b6d085"><circle cx="300" cy="420" r="3"/><circle cx="760" cy="400" r="3"/><circle cx="880" cy="470" r="2"/></g>
</svg>`;

export const churchyardBack = `<svg viewBox="0 0 960 210">
  <rect width="960" height="210" fill="#9cc2e8"/>
  <path d="M0 150 C160 120 320 140 480 126 S800 110 960 130 V210 H0 Z" fill="#6f8f4f"/>
  <g fill="#3f5f36"><circle cx="80" cy="150" r="60"/><circle cx="170" cy="130" r="70"/><circle cx="820" cy="140" r="64"/><circle cx="910" cy="150" r="56"/></g>
  <g fill="#7aa35a"><circle cx="690" cy="150" r="50"/><circle cx="740" cy="130" r="46"/></g>
</svg>`;

export const churchExterior = `<svg viewBox="0 0 460 300">
  <polygon points="150,152 172,108 452,108 460,152" fill="${SLATE}"/>
  <rect x="150" y="150" width="310" height="150" fill="#9b8f6c"/>
  <g stroke="#867a5a" stroke-width="2" opacity=".8"><line x1="150" y1="180" x2="460" y2="180"/><line x1="150" y1="210" x2="460" y2="210"/><line x1="150" y1="240" x2="460" y2="240"/><line x1="150" y1="270" x2="460" y2="270"/></g>
  <g fill="${SLATE_D}"><rect x="320" y="186" width="44" height="46"/><rect x="392" y="186" width="44" height="46"/></g>
  <g fill="#9b8f6c"><rect x="340" y="186" width="4" height="46"/><rect x="412" y="186" width="4" height="46"/></g>
  <rect x="40" y="56" width="112" height="244" fill="#8f8462"/>
  <g stroke="#7a7052" stroke-width="2" opacity=".8"><line x1="40" y1="100" x2="152" y2="100"/><line x1="40" y1="150" x2="152" y2="150"/><line x1="40" y1="200" x2="152" y2="200"/><line x1="40" y1="250" x2="152" y2="250"/></g>
  <g fill="#8f8462"><rect x="36" y="38" width="18" height="22"/><rect x="66" y="38" width="18" height="22"/><rect x="96" y="38" width="18" height="22"/><rect x="126" y="38" width="18" height="22"/></g>
  <g fill="#8f8462"><polygon points="36,40 45,6 54,40"/><polygon points="138,40 147,6 156,40"/></g>
  <path d="M84 128 V96 Q96 76 108 96 V128 Z" fill="${SLATE_D}"/>
  <line x1="96" y1="86" x2="96" y2="128" stroke="#8f8462" stroke-width="2"/>
  <circle cx="96" cy="168" r="16" fill="${BLUE_L}"/><circle cx="96" cy="168" r="12" fill="none" stroke="#e8b04a" stroke-width="1.5"/>
  <path d="M96 168 L96 158 M96 168 L104 172" stroke="#e8b04a" stroke-width="2"/>
  <path d="M84 250 V226 Q96 210 108 226 V250 Z" fill="${SLATE_D}"/>
  <polygon points="198,206 245,158 292,206" fill="#8f8462"/>
  <rect x="204" y="204" width="82" height="96" fill="#9b8f6c"/>
  <path d="M222 300 V246 Q245 214 268 246 V300 Z" fill="#7a7052"/>
  <g class="door-leaf"><path d="M228 300 V250 Q245 226 262 250 V300 Z" fill="#2a1d17"/></g>
  <rect x="238" y="180" width="14" height="18" rx="2" fill="${SLATE_D}"/>
</svg>`;

export const churchConifer = conifer(120, 300);
export const yew = `<svg viewBox="0 0 200 230">
  <rect x="92" y="170" width="16" height="60" fill="${WOOD_D}"/>
  <g fill="#2f4a2c"><circle cx="100" cy="90" r="80"/><circle cx="46" cy="140" r="46"/><circle cx="154" cy="136" r="46"/></g>
  <g fill="#3b5a34"><circle cx="80" cy="70" r="40"/><circle cx="130" cy="110" r="34"/></g>
</svg>`;

export const gravesA = `<svg viewBox="0 0 200 90">
  <path d="M10 90 V30 Q30 10 50 30 V90 Z" fill="${GRAVE}"/>
  <path d="M70 90 V44 Q86 28 102 44 V90 Z" fill="${GRAVE_D}" transform="rotate(-6 86 90)"/>
  <rect x="120" y="20" width="34" height="70" fill="${GRAVE}" transform="rotate(5 137 90)"/>
  <path d="M164 90 V50 Q178 38 192 50 V90 Z" fill="${GRAVE_D}"/>
  <g stroke="#6a6c65" stroke-width="2"><line x1="20" y1="44" x2="40" y2="44"/><line x1="20" y1="52" x2="40" y2="52"/><line x1="128" y1="36" x2="146" y2="36"/></g>
</svg>`;

export const gravesB = `<svg viewBox="0 0 180 90">
  <rect x="6" y="40" width="80" height="50" fill="${GRAVE_D}"/><rect x="0" y="34" width="92" height="10" fill="${GRAVE}"/>
  <path d="M104 90 V30 Q124 6 144 30 V90 Z" fill="${GRAVE}" transform="rotate(8 124 90)"/>
  <rect x="150" y="44" width="24" height="46" fill="${GRAVE_D}"/>
</svg>`;

export const churchyardCross = `<svg viewBox="0 0 60 150">
  <rect x="10" y="132" width="40" height="18" fill="${GRAVE_D}"/>
  <rect x="22" y="40" width="16" height="94" fill="${GRAVE}"/>
  <path d="M30 4 C40 4 44 12 44 20 H56 V36 H44 C44 46 38 52 30 52 C22 52 16 46 16 36 H4 V20 H16 C16 12 20 4 30 4 Z" fill="${GRAVE}"/>
  <circle cx="30" cy="28" r="7" fill="none" stroke="${GRAVE_D}" stroke-width="2"/>
  <g stroke="${GRAVE_D}" stroke-width="2" fill="none"><path d="M26 60 q4 6 8 0 q4 6 0 12 q-4 6 -8 0 q-4 6 0 12"/><path d="M26 96 q4 6 8 0 q4 6 0 12 q-4 6 -8 0"/></g>
</svg>`;

export const churchyardWall = coursedWall(1000, 70);

// ---------------------------------------------------------------- the Mechanics' Institute on Church Street

export const streetFlat = `<svg viewBox="0 0 1040 560">
  <rect width="1040" height="560" fill="#8e8c86"/>
  <rect y="0" width="1040" height="220" fill="#b9b19b"/>
  <rect y="214" width="1040" height="10" fill="#d8d2c0"/>
  <g stroke="#a39a82" stroke-width="2"><line x1="0" y1="70" x2="1040" y2="70"/><line x1="0" y1="140" x2="1040" y2="140"/></g>
  <g stroke="#f4efe6" stroke-width="6" stroke-dasharray="40 30" opacity=".6"><line x1="0" y1="420" x2="1040" y2="420"/></g>
  <g fill="#000" opacity=".12"><ellipse cx="520" cy="202" rx="350" ry="14"/></g>
</svg>`;

export const streetBack = `<svg viewBox="0 0 960 180">
  <rect width="960" height="180" fill="#9cc2e8"/>
  <path d="M0 120 C200 100 400 116 600 104 S860 100 960 110 V180 H0 Z" fill="#6f8f4f"/>
  <g fill="${STONE_D}"><rect x="20" y="100" width="150" height="80"/><rect x="790" y="96" width="170" height="84"/></g>
  <g fill="${SLATE}"><polygon points="12,104 95,70 178,104"/><polygon points="782,100 875,64 968,100"/></g>
</svg>`;

export const instituteFront = `<svg viewBox="0 -40 680 360">
  <rect x="592" y="0" width="64" height="70" fill="#a8946a"/>
  <rect x="0" y="62" width="680" height="258" fill="#c8b48a"/>
  <g stroke="#b29e75" stroke-width="2"><line x1="0" y1="100" x2="680" y2="100"/><line x1="0" y1="140" x2="680" y2="140"/><line x1="0" y1="180" x2="680" y2="180"/><line x1="0" y1="220" x2="680" y2="220"/><line x1="0" y1="260" x2="680" y2="260"/><line x1="0" y1="300" x2="680" y2="300"/></g>
  <rect x="0" y="52" width="680" height="14" fill="#2c3038"/>
  <path d="M262 74 V40 A78 78 0 0 1 418 40 V74 Z" fill="#2c3038"/>
  <path d="M272 120 V48 A68 68 0 0 1 408 48 V120 Z" fill="#c8b48a"/>
  <path d="M296 128 V60 A44 44 0 0 1 384 60 V128 Z" fill="#f4efe6"/>
  <path d="M302 124 V62 A38 38 0 0 1 378 62 V124 Z" fill="${BLUE}"/>
  <g fill="#8fb0d8"><rect x="310" y="76" width="26" height="44"/><rect x="344" y="76" width="26" height="44"/><path d="M310 74 V64 A30 30 0 0 1 336 50 V74 Z"/><path d="M344 74 V50 A30 30 0 0 1 370 64 V74 Z"/></g>
  <rect x="330" y="20" width="20" height="30" fill="#b29e75"/>
  ${[70, 510].map((x) => `<rect x="${x - 8}" y="82" width="116" height="84" fill="#b29e75"/><rect x="${x}" y="88" width="100" height="72" fill="#f4efe6"/><rect x="${x + 5}" y="92" width="90" height="64" fill="${BLUE}"/><g fill="#8fb0d8"><rect x="${x + 10}" y="96" width="36" height="26"/><rect x="${x + 54}" y="96" width="36" height="26"/><rect x="${x + 10}" y="126" width="36" height="26"/><rect x="${x + 54}" y="126" width="36" height="26"/></g><rect x="${x - 14}" y="166" width="128" height="10" fill="#b29e75"/>`).join('')}
  ${[56, 504].map((x) => `<path d="M${x} 306 V214 A58 58 0 0 1 ${x + 116} 214 V306 Z" fill="#b29e75"/><path d="M${x + 6} 302 V216 A52 52 0 0 1 ${x + 110} 216 V302 Z" fill="#f4efe6"/><path d="M${x + 11} 298 V218 A47 47 0 0 1 ${x + 105} 218 V298 Z" fill="#2c4a3a"/><g stroke="#f4efe6" stroke-width="3"><line x1="${x + 58}" y1="172" x2="${x + 58}" y2="298"/><line x1="${x + 11}" y1="236" x2="${x + 105}" y2="236"/></g>`).join('')}
  <rect x="236" y="130" width="208" height="30" fill="#b9a57c"/>
  <rect x="244" y="160" width="192" height="12" fill="#a8946a"/>
  <rect x="256" y="172" width="24" height="134" rx="4" fill="#cdb990"/><rect x="400" y="172" width="24" height="134" rx="4" fill="#cdb990"/>
  <rect x="298" y="180" width="84" height="22" fill="#f4efe6"/>
  <text x="340" y="190" text-anchor="middle" font-family="Georgia,serif" font-size="7" fill="#2a2530">Eyam Mechanics Institute</text>
  <text x="340" y="198" text-anchor="middle" font-family="Georgia,serif" font-size="7" fill="#2a2530">Village Hall</text>
  <g class="door-leaf"><rect x="300" y="204" width="80" height="102" fill="${BLUE}"/><g fill="none" stroke="#162c5c" stroke-width="3"><rect x="308" y="212" width="28" height="40"/><rect x="344" y="212" width="28" height="40"/><rect x="308" y="260" width="28" height="40"/><rect x="344" y="260" width="28" height="40"/></g><line x1="340" y1="204" x2="340" y2="306" stroke="#162c5c" stroke-width="2"/></g>
  <rect x="286" y="306" width="108" height="14" fill="#9e9575"/>
  <rect x="180" y="226" width="62" height="48" fill="${WOOD}"/><g fill="#eef2f4"><rect x="185" y="231" width="24" height="38"/><rect x="213" y="231" width="24" height="38"/></g>
  <g stroke="#2a2530" stroke-width="1.5"><line x1="188" y1="240" x2="206" y2="240"/><line x1="188" y1="248" x2="204" y2="248"/><line x1="216" y1="242" x2="234" y2="242"/></g>
  <line x1="452" y1="150" x2="486" y2="150" stroke="#2a2530" stroke-width="3"/><rect x="468" y="154" width="24" height="34" fill="#1f3b2e"/><rect x="472" y="160" width="16" height="20" fill="#f4efe6"/>
  <path d="M440 222 L470 206 L500 222 V282 H440 Z" fill="#1d1d22"/>
  <text x="470" y="238" text-anchor="middle" font-family="Georgia,serif" font-size="5.5" fill="#f4efe6">A WARM WELCOME</text>
  <text x="470" y="246" text-anchor="middle" font-family="Georgia,serif" font-size="5.5" fill="#f4efe6">TO ALL</text>
  <g stroke="#f4efe6" stroke-width="1" opacity=".8"><line x1="448" y1="254" x2="492" y2="254"/><line x1="448" y1="262" x2="488" y2="262"/><line x1="448" y1="270" x2="492" y2="270"/></g>
</svg>`;



// ---------------------------------------------------------------- the green and the stocks

export const greenFlat = `<svg viewBox="0 0 1040 560">
  <rect width="1040" height="560" fill="#7fb54f"/>
  <g fill="#8fc25c"><ellipse cx="300" cy="420" rx="220" ry="60"/><ellipse cx="800" cy="460" rx="200" ry="50"/></g>
  <g fill="#f2d24e"><circle cx="220" cy="470" r="3"/><circle cx="420" cy="500" r="3"/><circle cx="640" cy="430" r="3"/><circle cx="760" cy="510" r="3"/><circle cx="900" cy="440" r="3"/><circle cx="560" cy="520" r="3"/></g>
  <path d="M600 230 L1040 210 L1040 250 L620 262 Z" fill="#b9b19b"/>
  <g fill="#000" opacity=".12"><ellipse cx="190" cy="182" rx="120" ry="14"/><ellipse cx="800" cy="232" rx="210" ry="12"/><ellipse cx="470" cy="402" rx="90" ry="8"/><ellipse cx="525" cy="232" rx="70" ry="8"/></g>
</svg>`;

export const greenBack = `<svg viewBox="0 0 960 200">
  <rect width="960" height="200" fill="#9cc2e8"/>
  <path d="M0 130 C200 110 400 126 600 116 S860 112 960 122 V200 H0 Z" fill="#6f8f4f"/>
  <g fill="#5f8a44"><circle cx="420" cy="120" r="50"/><circle cx="500" cy="110" r="56"/><circle cx="580" cy="124" r="46"/><circle cx="880" cy="110" r="60"/></g>
  <g stroke="#2a2530" stroke-width="2"><line x1="0" y1="176" x2="460" y2="176"/>${Array.from({ length: 24 }, (_, i) => `<line x1="${i * 20}" y1="160" x2="${i * 20}" y2="196"/>`).join('')}</g>
  ${[40, 180, 320].map((x) => `<g fill="#3a4a3a"><rect x="${x}" y="170" width="70" height="8"/><rect x="${x}" y="158" width="70" height="6"/><rect x="${x + 4}" y="178" width="4" height="16"/><rect x="${x + 62}" y="178" width="4" height="16"/></g>`).join('')}
</svg>`;

export const chestnut = `<svg viewBox="0 0 260 300">
  <path d="M118 300 C120 240 112 200 100 170 L124 168 C132 200 140 240 142 300 Z" fill="#4e3b2a"/>
  <path d="M120 200 L70 150 M132 190 L190 140" stroke="#4e3b2a" stroke-width="10" stroke-linecap="round"/>
  <g fill="#4f7d3a"><circle cx="130" cy="100" r="96"/><circle cx="60" cy="140" r="56"/><circle cx="204" cy="136" r="54"/></g>
  <g fill="#6a9a4a"><circle cx="100" cy="70" r="50"/><circle cx="170" cy="100" r="44"/><circle cx="60" cy="130" r="30"/></g>
</svg>`;

export const birch = `<svg viewBox="0 0 100 280">
  <rect x="44" y="60" width="12" height="220" fill="#e8e4da"/>
  <g fill="#3a3530"><rect x="44" y="100" width="8" height="3"/><rect x="48" y="150" width="8" height="3"/><rect x="44" y="200" width="10" height="3"/><rect x="46" y="240" width="8" height="3"/></g>
  <g fill="#8fb36a" opacity=".85"><circle cx="50" cy="60" r="44"/><circle cx="30" cy="100" r="26"/><circle cx="72" cy="96" r="24"/></g>
</svg>`;

export const infoCentre = `<svg viewBox="0 0 400 210">
  <rect x="80" y="0" width="22" height="44" fill="#8f8462"/><rect x="76" y="0" width="30" height="8" fill="#a3624a"/>
  <polygon points="30,92 70,26 330,26 350,92" fill="#5e6470"/>
  <rect x="40" y="88" width="300" height="122" fill="#a0946f"/>
  <g stroke="#8a7f5e" stroke-width="2"><line x1="40" y1="120" x2="340" y2="120"/><line x1="40" y1="150" x2="340" y2="150"/><line x1="40" y1="180" x2="340" y2="180"/></g>
  <rect x="96" y="118" width="48" height="44" fill="#3a3530"/><rect x="104" y="124" width="32" height="34" fill="#1d1d22"/>
  <rect x="72" y="116" width="22" height="48" fill="${TEAL}"/><rect x="146" y="116" width="22" height="48" fill="${TEAL}"/>
  <circle cx="132" cy="130" r="5" fill="#f4efe6"/><text x="132" y="133" text-anchor="middle" font-family="Georgia,serif" font-size="8" fill="#1d1d22">i</text>
  <rect x="196" y="104" width="76" height="106" fill="#1d1d22"/>
  <rect x="210" y="120" width="40" height="40" fill="#5a5a60"/>
  <g class="door-leaf"><rect x="178" y="104" width="18" height="106" fill="${TEAL}"/></g>
  <rect x="272" y="104" width="18" height="106" fill="${TEAL}"/>
  <rect x="216" y="168" width="40" height="12" rx="2" fill="#6b4226"/>
  <polygon points="338,92 370,56 400,92" fill="#5e6470"/><rect x="340" y="90" width="60" height="120" fill="#b3a780"/>
  <rect x="356" y="110" width="22" height="34" fill="#f4efe6"/><rect x="360" y="114" width="14" height="26" fill="#3a4a5a"/>
</svg>`;

export const infoBoards = `<svg viewBox="0 0 150 110">
  ${[0, 78].map((x) => `<g transform="translate(${x} 0)"><rect x="4" y="40" width="6" height="70" fill="#1d1d22"/><rect x="62" y="40" width="6" height="70" fill="#1d1d22"/><rect x="0" y="6" width="72" height="56" fill="#1d1d22"/><rect x="5" y="11" width="62" height="46" fill="#cfd8a8"/><rect x="10" y="16" width="26" height="18" fill="#6f8f4f"/><g stroke="#2a2530" stroke-width="1.5"><line x1="40" y1="18" x2="62" y2="18"/><line x1="40" y1="24" x2="60" y2="24"/><line x1="10" y1="40" x2="62" y2="40"/><line x1="10" y1="46" x2="58" y2="46"/></g></g>`).join('')}
</svg>`;

export const stocks = `<svg viewBox="0 0 180 110">
  <path d="M34 110 L30 20 Q44 6 58 20 L56 110 Z" fill="#8f8462"/>
  <path d="M124 110 L122 20 Q136 6 150 20 L148 110 Z" fill="#8f8462"/>
  <g fill="#7a7052"><circle cx="40" cy="50" r="2"/><circle cx="48" cy="80" r="2"/><circle cx="132" cy="60" r="2"/><circle cx="140" cy="90" r="2"/></g>
  <rect x="54" y="58" width="72" height="16" fill="#6b4226"/>
  <rect x="54" y="74" width="72" height="16" fill="#5e3720"/>
  <g fill="#2a1d17"><path d="M68 74 a7 7 0 0 1 14 0 z"/><path d="M98 74 a7 7 0 0 1 14 0 z"/><path d="M68 74 a7 7 0 0 0 14 0 z"/><path d="M98 74 a7 7 0 0 0 14 0 z"/></g>
</svg>`;

export const stonePost = `<svg viewBox="0 0 40 70"><path d="M8 70 L10 14 Q20 2 30 14 L32 70 Z" fill="#8f8462"/><path d="M20 4 L30 14 L32 70 L22 70 Z" fill="#7a7052"/></svg>`;

// ---------------------------------------------------------------- the VeeCee (Village Club, upstairs)

export const clubWall = `<svg viewBox="0 0 900 230">
  <rect width="900" height="230" fill="#e9dcc0"/>
  <rect y="120" width="900" height="110" fill="#6b4226"/>
  <g stroke="#4e2d19" stroke-width="3">${Array.from({ length: 18 }, (_, i) => `<line x1="${i * 50 + 25}" y1="120" x2="${i * 50 + 25}" y2="230"/>`).join('')}</g>
  <rect y="114" width="900" height="8" fill="#4e2d19"/>
  ${[60, 760].map((x) => `<path d="M${x} 110 V40 A40 40 0 0 1 ${x + 80} 40 V110 Z" fill="${BLUE}"/><path d="M${x + 6} 106 V42 A34 34 0 0 1 ${x + 74} 42 V106 Z" fill="#9cc2e8"/><line x1="${x + 40}" y1="10" x2="${x + 40}" y2="106" stroke="${BLUE}" stroke-width="3"/>`).join('')}
  <circle cx="240" cy="70" r="30" fill="#1d1d22"/><circle cx="240" cy="70" r="24" fill="#2c6e49"/><circle cx="240" cy="70" r="16" fill="#e8dcc0"/><circle cx="240" cy="70" r="8" fill="#b5352c"/><circle cx="240" cy="70" r="3" fill="#1d1d22"/>
  <rect x="470" y="20" width="230" height="16" fill="#4e2d19"/>
  <g>${Array.from({ length: 8 }, (_, i) => `<rect x="${484 + i * 26}" y="36" width="10" height="${30 + (i % 3) * 8}" rx="2" fill="${['#b5352c', '#e8b04a', '#3d7a63', '#8d6a86'][i % 4]}"/>`).join('')}</g>
  <rect x="470" y="84" width="230" height="8" fill="#4e2d19"/>
  <g fill="#f4efe6">${Array.from({ length: 6 }, (_, i) => `<rect x="${490 + i * 34}" y="96" width="14" height="18" rx="2"/>`).join('')}</g>
</svg>`;

export const clubBar = `<svg viewBox="0 0 380 130">
  <rect x="0" y="40" width="380" height="90" fill="#5e3720"/>
  <rect x="-4" y="30" width="388" height="14" fill="#3f2414"/>
  <g stroke="#3f2414" stroke-width="3"><line x1="76" y1="44" x2="76" y2="130"/><line x1="152" y1="44" x2="152" y2="130"/><line x1="228" y1="44" x2="228" y2="130"/><line x1="304" y1="44" x2="304" y2="130"/></g>
  ${[120, 150, 180, 210].map((x, i) => `<rect x="${x}" y="6" width="8" height="26" fill="#f4efe6"/><rect x="${x - 3}" y="0" width="14" height="10" rx="3" fill="${['#b5352c', '#e8b04a', '#3d7a63', '#2f56a8'][i]}"/>`).join('')}
  <g fill="#e2b75a"><rect x="280" y="10" width="14" height="22" rx="2"/><rect x="300" y="12" width="14" height="20" rx="2"/></g>
  ${playSign(90, 62)}
</svg>`;

export const snookerTable = `<svg viewBox="0 0 320 110">
  <rect x="0" y="20" width="320" height="16" rx="4" fill="#4e2d19"/>
  <rect x="8" y="14" width="304" height="8" fill="#2c6e49"/>
  <rect x="10" y="36" width="300" height="34" fill="#5e3720"/>
  <g fill="#4e2d19"><rect x="20" y="70" width="18" height="40"/><rect x="151" y="70" width="18" height="40"/><rect x="282" y="70" width="18" height="40"/></g>
  <g><circle cx="120" cy="10" r="5" fill="#b5352c"/><circle cx="132" cy="10" r="5" fill="#b5352c"/><circle cx="210" cy="10" r="5" fill="#f4efe6"/><circle cx="60" cy="10" r="5" fill="#1d1d22"/></g>
  <line x1="220" y1="6" x2="318" y2="-6" stroke="#c9a46a" stroke-width="4" stroke-linecap="round"/>
</svg>`;

export const clubTable = `<svg viewBox="0 0 170 90">
  <rect x="10" y="30" width="150" height="10" rx="3" fill="#6b4226"/>
  <rect x="80" y="40" width="10" height="50" fill="#4e2d19"/><rect x="50" y="84" width="70" height="6" fill="#4e2d19"/>
  <g><rect x="40" y="6" width="16" height="24" rx="2" fill="#e2b75a"/><rect x="40" y="6" width="16" height="6" fill="#f4efe6"/><rect x="110" y="8" width="16" height="22" rx="2" fill="#5e3720"/><rect x="110" y="8" width="16" height="5" fill="#e8dcc0"/></g>
</svg>`;

export const stairsDown = `<svg viewBox="0 0 110 200">
  <path d="M0 200 V50 a55 55 0 0 1 110 0 V200 Z" fill="#4e2d19"/>
  <path d="M14 200 V56 a41 41 0 0 1 82 0 V200 Z" fill="#2a1d17"/>
  <g fill="#6b4226">${Array.from({ length: 6 }, (_, i) => `<rect x="${14 + i * 8}" y="${120 + i * 14}" width="${82 - i * 16}" height="8"/>`).join('')}</g>
  <rect x="80" y="60" width="6" height="140" fill="#c9a46a"/>
</svg>`;

// ---------------------------------------------------------------- moving parts on Church Street

const wheel = (cx: number, cy: number) => `<g class="wheel"><circle cx="${cx}" cy="${cy}" r="21" fill="none" stroke="#1d1d22" stroke-width="5"/>
  <g stroke="#6b6f7a" stroke-width="1.5"><line x1="${cx - 19}" y1="${cy}" x2="${cx + 19}" y2="${cy}"/><line x1="${cx}" y1="${cy - 19}" x2="${cx}" y2="${cy + 19}"/><line x1="${cx - 13}" y1="${cy - 13}" x2="${cx + 13}" y2="${cy + 13}"/><line x1="${cx - 13}" y1="${cy + 13}" x2="${cx + 13}" y2="${cy - 13}"/></g>
  <circle cx="${cx}" cy="${cy}" r="3" fill="#1d1d22"/></g>`;

/** A cyclist. The wheels are `.wheel` groups, so CSS can spin them with --pull as the bike rolls. */
export const cyclist = `<svg viewBox="0 0 130 110">
  ${wheel(28, 86)}${wheel(102, 86)}
  <g stroke="#2f56a8" stroke-width="4" stroke-linecap="round" fill="none"><path d="M28 86 L54 86 L80 54 L46 54 Z"/><path d="M80 54 L102 86"/><path d="M46 54 L42 44"/><path d="M80 54 L84 42"/></g>
  <rect x="34" y="40" width="16" height="5" rx="2" fill="#1d1d22"/><path d="M80 42 h10" stroke="#1d1d22" stroke-width="4" stroke-linecap="round"/>
  <path d="M46 42 L60 70 L56 86" stroke="#2a2530" stroke-width="7" stroke-linecap="round" fill="none"/>
  <path d="M46 42 L64 18 L88 40" stroke="#c4473a" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <circle cx="68" cy="10" r="8" fill="#e9c6a5"/><path d="M59 9 a9 8 0 0 1 18 0 z" fill="#e8b04a"/>
</svg>`;

/** Someone on the pavement. The raised arm is the `.arm` group, swung by --pull from the lever. */
export const walker = `<svg viewBox="0 0 60 120">
  <ellipse cx="30" cy="117" rx="16" ry="3" fill="#000" opacity=".15"/>
  <g fill="#2a2530"><rect x="21" y="78" width="8" height="38" rx="3"/><rect x="31" y="78" width="8" height="38" rx="3"/></g>
  <path d="M16 44 Q30 36 44 44 L46 84 H14 Z" fill="#3d7a63"/>
  <path d="M18 48 L12 78" stroke="#3d7a63" stroke-width="8" stroke-linecap="round"/><circle cx="12" cy="80" r="4" fill="#e9c6a5"/>
  <g class="arm"><path d="M42 48 L48 78" stroke="#3d7a63" stroke-width="8" stroke-linecap="round"/><circle cx="48" cy="81" r="4.5" fill="#e9c6a5"/></g>
  <circle cx="30" cy="28" r="11" fill="#e9c6a5"/><path d="M19 26 a11 10 0 0 1 22 -2 q-6 -4 -12 -2 q-6 1 -10 4 z" fill="#5e3720"/>
  <path d="M22 44 h16" stroke="#e8b04a" stroke-width="4" stroke-linecap="round"/>
</svg>`;


// ---------------------------------------------------------------- the sports field: cricket and the pump track

export const sportsFlat = `<svg viewBox="0 0 1040 560">
  <rect width="1040" height="560" fill="#6fa847"/>
  <ellipse cx="270" cy="330" rx="240" ry="180" fill="#7db653"/>
  <g fill="#86bf5b">${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${60 + i * 70}" y="160" width="35" height="340"/>`).join('')}</g>
  <ellipse cx="270" cy="330" rx="240" ry="180" fill="none" stroke="#f4efe6" stroke-width="3" stroke-dasharray="6 10" opacity=".8"/>
  <rect x="252" y="214" width="36" height="232" fill="#d8cfa0"/>
  <g stroke="#f4efe6" stroke-width="3"><line x1="244" y1="236" x2="296" y2="236"/><line x1="244" y1="424" x2="296" y2="424"/></g>
  <rect x="560" y="170" width="450" height="300" rx="120" fill="none" stroke="#4a4a50" stroke-width="44"/>
  <rect x="560" y="170" width="450" height="300" rx="120" fill="none" stroke="#5b5b62" stroke-width="2" stroke-dasharray="14 12"/>
  <g fill="#3d3d43"><path d="M560 220 a120 120 0 0 1 60 -50 l10 20 a100 100 0 0 0 -50 42 z"/><path d="M1010 420 a120 120 0 0 1 -60 50 l-10 -20 a100 100 0 0 0 50 -42 z"/></g>
  <g fill="#000" opacity=".12"><ellipse cx="190" cy="162" rx="120" ry="12"/><ellipse cx="270" cy="222" rx="16" ry="4"/><ellipse cx="270" cy="442" rx="16" ry="4"/><ellipse cx="930" cy="152" rx="50" ry="6"/></g>
</svg>`;

export const sportsBack = `<svg viewBox="0 0 960 190">
  <rect width="960" height="190" fill="#9cc2e8"/>
  <path d="M0 110 C160 80 320 100 480 84 S800 70 960 94 V190 H0 Z" fill="${MOOR}"/>
  <path d="M0 150 C200 130 400 146 600 136 S860 130 960 140 V190 H0 Z" fill="#6f8f4f"/>
  <g fill="#4f7d3a"><circle cx="60" cy="140" r="44"/><circle cx="130" cy="130" r="50"/><circle cx="880" cy="132" r="48"/></g>
  <g stroke="#f4efe6" stroke-width="5" fill="none"><path d="M560 186 V150 H660 V186"/></g>
  <g stroke="#f4efe6" stroke-width="1" opacity=".6"><path d="M564 152 L656 184 M564 184 L656 152"/></g>
</svg>`;

export const pavilion = `<svg viewBox="0 0 220 150">
  <polygon points="0,52 110,4 220,52" fill="#2f5a3a"/>
  <rect x="10" y="50" width="200" height="100" fill="#f4efe6"/>
  <g stroke="#ddd6c6" stroke-width="2">${[62, 74, 86, 98, 110, 122, 134].map((y) => `<line x1="10" y1="${y}" x2="210" y2="${y}"/>`).join('')}</g>
  <rect x="10" y="50" width="200" height="16" fill="#2f5a3a"/>
  <circle cx="110" cy="34" r="11" fill="#f4efe6"/><circle cx="110" cy="34" r="8" fill="none" stroke="#2a2530" stroke-width="1.5"/><path d="M110 34 v-6 M110 34 l4 2" stroke="#2a2530" stroke-width="1.5"/>
  ${[24, 74, 146, 196].map((x) => `<rect x="${x - 4}" y="66" width="8" height="84" fill="#e6dfcf"/>`).join('')}
  <rect x="34" y="82" width="34" height="26" fill="#3a4a5a"/><rect x="152" y="82" width="34" height="26" fill="#3a4a5a"/>
  <rect x="94" y="80" width="32" height="70" fill="#2f5a3a"/>
  <rect x="0" y="140" width="220" height="10" fill="#8a7a5a"/>
</svg>`;

export const stumps = `<svg viewBox="0 0 24 40">
  <g fill="#f4efe6"><rect x="3" y="6" width="4" height="34"/><rect x="10" y="6" width="4" height="34"/><rect x="17" y="6" width="4" height="34"/></g>
  <g fill="#c9a46a"><rect x="2" y="3" width="10" height="3" rx="1"/><rect x="12" y="3" width="10" height="3" rx="1"/></g>
</svg>`;

export const sightscreen = `<svg viewBox="0 0 120 90">
  <rect x="4" y="4" width="112" height="66" fill="#f4efe6" stroke="#ddd6c6" stroke-width="2"/>
  <g fill="#6b4226"><rect x="14" y="70" width="8" height="16"/><rect x="98" y="70" width="8" height="16"/></g>
  <circle cx="18" cy="86" r="4" fill="#2a2530"/><circle cx="102" cy="86" r="4" fill="#2a2530"/>
</svg>`;

export const pumpSign = `<svg viewBox="0 0 100 90">
  <rect x="14" y="40" width="6" height="50" fill="${WOOD_D}"/><rect x="80" y="40" width="6" height="50" fill="${WOOD_D}"/>
  <rect x="2" y="4" width="96" height="46" rx="4" fill="#1f3b2e"/>
  <text x="50" y="22" text-anchor="middle" font-family="Impact,Anton,sans-serif" font-size="12" fill="#f2d24e" letter-spacing=".5">EYAM</text>
  <text x="50" y="38" text-anchor="middle" font-family="Impact,Anton,sans-serif" font-size="12" fill="#f4efe6" letter-spacing=".5">PUMP TRACK</text>
</svg>`;

/** The rollers in front of the pump-track rider: asphalt humps the bike bobs over. */
export const rollers = `<svg viewBox="0 0 420 26">
  <path d="M0 26 ${Array.from({ length: 6 }, (_, i) => `Q${i * 70 + 35} -6 ${i * 70 + 70} 26`).join(' ')} Z" fill="#4a4a50"/>
  <path d="M0 26 ${Array.from({ length: 6 }, (_, i) => `Q${i * 70 + 35} -6 ${i * 70 + 70} 26`).join(' ')}" fill="none" stroke="#5b5b62" stroke-width="2"/>
</svg>`;

/** A BMX rider, crouched and pumping. `.wheel` groups spin; the whole drawing bobs (see the book's css). */
export const bmx = `<svg viewBox="0 0 110 95">
  ${[24, 86].map((cx) => `<g class="wheel"><circle cx="${cx}" cy="76" r="16" fill="none" stroke="#1d1d22" stroke-width="5"/><g stroke="#6b6f7a" stroke-width="1.5"><line x1="${cx - 14}" y1="76" x2="${cx + 14}" y2="76"/><line x1="${cx}" y1="62" x2="${cx}" y2="90"/></g><circle cx="${cx}" cy="76" r="3" fill="#1d1d22"/></g>`).join('')}
  <g stroke="#e8b04a" stroke-width="4" stroke-linecap="round" fill="none"><path d="M24 76 L46 76 L70 50 L40 52 Z"/><path d="M70 50 L86 76"/><path d="M70 50 L74 38"/></g>
  <path d="M68 38 h12" stroke="#1d1d22" stroke-width="4" stroke-linecap="round"/>
  <path d="M44 48 L52 64 L46 76" stroke="#2a2530" stroke-width="7" stroke-linecap="round" fill="none"/>
  <path d="M44 46 L58 26 L76 38" stroke="#3d7a63" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <circle cx="64" cy="16" r="9" fill="#e9c6a5"/><path d="M54 15 a10 9 0 0 1 20 -1 l4 2 h-24 z" fill="#b5352c"/>
</svg>`;

// ---------------------------------------------------------------- Eyam Hall (village overview)

const leaded = (x: number, y: number, w: number, h: number, lights: number) => {
  const lw = w / lights;
  return `<rect x="${x - 2}" y="${y - 2}" width="${w + 4}" height="${h + 4}" fill="#8a7d5c"/>` +
    Array.from({ length: lights }, (_, i) => `<rect x="${(x + i * lw + 1).toFixed(1)}" y="${y}" width="${(lw - 2).toFixed(1)}" height="${h}" fill="url(#hallLead)"/>`).join('');
};

/** Eyam Hall: an E-plan front, two gabled wings and a central gable, mullioned and leaded windows. */
export const eyamHall = `<svg viewBox="0 0 260 210">
  <defs><pattern id="hallLead" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#3a4250"/><path d="M0 0 V6 M0 0 H6" stroke="#b9bcc0" stroke-width=".8"/></pattern></defs>
  <polygon points="80,62 130,30 180,62" fill="#a3946e"/>
  <rect x="80" y="60" width="100" height="150" fill="#ab9c76"/>
  ${[0, 180].map((x) => `<polygon points="${x},44 ${x + 40},4 ${x + 80},44" fill="#a3946e"/><rect x="${x}" y="42" width="80" height="168" fill="#b1a27b"/>`).join('')}
  <g stroke="#958760" stroke-width="2.5"><line x1="0" y1="100" x2="260" y2="100"/><line x1="0" y1="152" x2="260" y2="152"/></g>
  <g stroke="#a3946e" stroke-width="1" opacity=".7">${[70, 84, 116, 130, 168, 184, 198].map((y) => `<line x1="0" y1="${y}" x2="260" y2="${y}"/>`).join('')}</g>
  ${leaded(22, 52, 36, 20, 3)}${leaded(202, 52, 36, 20, 3)}
  ${leaded(14, 110, 52, 26, 4)}${leaded(194, 110, 52, 26, 4)}
  ${leaded(14, 162, 52, 26, 4)}${leaded(194, 162, 52, 26, 4)}
  ${leaded(94, 74, 30, 18, 3)}${leaded(136, 74, 30, 18, 3)}
  ${leaded(94, 112, 30, 22, 3)}${leaded(136, 112, 30, 22, 3)}
  ${leaded(90, 166, 26, 22, 3)}${leaded(144, 166, 26, 22, 3)}
  <g fill="#c4473a"><circle cx="118" cy="168" r="7"/><circle cx="118" cy="182" r="7"/><circle cx="119" cy="196" r="6"/><circle cx="142" cy="168" r="7"/><circle cx="142" cy="182" r="7"/><circle cx="141" cy="196" r="6"/><circle cx="124" cy="160" r="7"/><circle cx="136" cy="160" r="7"/><circle cx="130" cy="157" r="6"/></g>
  <g fill="#d9773b"><circle cx="116" cy="175" r="4"/><circle cx="144" cy="189" r="4"/><circle cx="128" cy="156" r="4"/><circle cx="121" cy="190" r="3"/></g>
  <g class="door-leaf"><rect x="122" y="166" width="16" height="34" fill="#2c2f36"/><line x1="130" y1="166" x2="130" y2="200" stroke="#1d1f24" stroke-width="1.2"/></g>
  <g fill="#9e9575"><rect x="110" y="200" width="40" height="4"/><rect x="106" y="204" width="48" height="6"/></g>
  <g fill="#4f7d3a"><ellipse cx="62" cy="200" rx="18" ry="12"/><ellipse cx="200" cy="200" rx="18" ry="12"/></g>
</svg>`;

// ---------------------------------------------------------------- Eyam Museum

export const museumFlat = `<svg viewBox="0 0 1040 560">
  <rect width="1040" height="560" fill="#cfc6ad"/>
  <g fill="#bdb398">${Array.from({ length: 40 }, (_, i) => `<circle cx="${(i * 97) % 1040}" cy="${40 + ((i * 53) % 300)}" r="2"/>`).join('')}</g>
  <rect y="360" width="1040" height="32" fill="#a39b88"/>
  <rect y="392" width="1040" height="168" fill="#7c7a74"/>
  <g stroke="#e8c85a" stroke-width="3"><line x1="0" y1="404" x2="1040" y2="404"/><line x1="0" y1="410" x2="1040" y2="410"/></g>
  <g fill="#000" opacity=".12"><ellipse cx="720" cy="182" rx="290" ry="14"/><ellipse cx="520" cy="382" rx="480" ry="10"/></g>
</svg>`;

export const museumBack = `<svg viewBox="0 0 960 190">
  <rect width="960" height="190" fill="#8fbbe6"/>
  <g fill="#4f7d3a"><circle cx="60" cy="120" r="70"/><circle cx="170" cy="110" r="76"/><circle cx="290" cy="130" r="60"/><circle cx="900" cy="110" r="74"/></g>
  <g fill="#6a9a4a"><circle cx="120" cy="90" r="44"/><circle cx="860" cy="80" r="40"/></g>
</svg>`;

export const museum = `<svg viewBox="0 0 560 300">
  <defs>
    <pattern id="musLead" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#3e5a46"/><path d="M0 0 V7 M0 0 H7" stroke="#c8ccc4" stroke-width=".8"/></pattern>
    <pattern id="musDash" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#d8d0c2"/><circle cx="2" cy="2" r=".9" fill="#b8ae9c"/><circle cx="5" cy="4.5" r=".8" fill="#c4baa8"/></pattern>
  </defs>
  <polygon points="0,160 55,124 110,160" fill="#5e6470"/><rect x="0" y="158" width="110" height="142" fill="#c2b28a"/>
  <rect x="20" y="196" width="70" height="44" fill="#f4efe6"/><g fill="url(#musLead)"><rect x="24" y="200" width="20" height="36"/><rect x="48" y="200" width="16" height="36"/><rect x="66" y="200" width="20" height="36"/></g>
  <rect x="124" y="74" width="26" height="40" fill="#a8946a"/><rect x="121" y="70" width="32" height="8" fill="#8a7a5a"/>
  <polygon points="100,126 330,4 560,126" fill="#4e2d19"/>
  <polygon points="122,120 330,14 538,120" fill="url(#musDash)"/>
  <g fill="#4e2d19">${[200, 240, 280, 320, 360, 400, 440, 480].map((x) => { const top = 14 + Math.abs(x - 330) * (106 / 208); return `<rect x="${x - 4}" y="${top.toFixed(0)}" width="8" height="${(120 - top).toFixed(0)}"/>`; }).join('')}</g>
  <rect x="110" y="116" width="440" height="8" fill="#4e2d19"/>
  <rect x="110" y="124" width="440" height="176" fill="#c8b48a"/>
  <g stroke="#b29e75" stroke-width="2">${[146, 168, 190, 212, 234, 256, 278].map((y) => `<line x1="110" y1="${y}" x2="550" y2="${y}"/>`).join('')}</g>
  <rect x="296" y="128" width="128" height="60" fill="#f4efe6"/>
  <g fill="url(#musLead)">${[300, 331, 362, 393].map((x) => `<rect x="${x}" y="132" width="27" height="52"/>`).join('')}</g>
  <rect x="290" y="188" width="140" height="6" fill="#b29e75"/>
  <rect x="150" y="172" width="104" height="58" fill="#f4efe6" stroke="#ddd6c6" stroke-width="2"/>
  <text x="202" y="212" text-anchor="middle" font-family="Figtree,Arial,sans-serif" font-size="12" letter-spacing="1.2" fill="#2a2530">EYAM MUSEUM</text>
  <rect x="126" y="200" width="18" height="22" fill="#2e8b57"/><path d="M135 205 v12 M129 211 h12" stroke="#f4efe6" stroke-width="3"/>
  <rect x="258" y="206" width="84" height="56" fill="#f4efe6"/>
  <g fill="url(#musLead)">${[262, 289, 316].map((x) => `<rect x="${x}" y="210" width="23" height="48"/>`).join('')}</g>
  <rect x="436" y="210" width="74" height="56" fill="#f4efe6"/>
  <g fill="url(#musLead)">${[440, 464, 488].map((x) => `<rect x="${x}" y="214" width="20" height="48"/>`).join('')}</g>
  <path d="M348 300 V226 Q382 190 416 226 V300 Z" fill="#b29e75"/>
  <g class="door-leaf"><path d="M356 300 V230 Q382 202 408 230 V300 Z" fill="#5a2e1e"/><line x1="382" y1="214" x2="382" y2="300" stroke="#3f1f14" stroke-width="2"/></g>
  <rect x="518" y="204" width="26" height="40" fill="#1f3b2e"/><rect x="522" y="210" width="18" height="20" fill="#e8e4da"/>
</svg>`;

/** The low gritstone wall in front of the museum, with railings, and a flight of steps rising left to right. */
export const museumWall = `<svg viewBox="0 0 960 130">
  <rect x="80" y="80" width="18" height="50" fill="#8f8462"/><rect x="77" y="76" width="24" height="8" fill="#a39874"/>
  <path d="M100 130 ${Array.from({ length: 7 }, (_, i) => `V${130 - 15 * (i + 1)} H${100 + 40 * (i + 1)}`).join(' ')} V130 Z" fill="#a39874"/>
  <g stroke="#8a7f5e" stroke-width="2">${Array.from({ length: 7 }, (_, i) => `<line x1="${100 + 40 * i}" y1="${130 - 15 * (i + 1)}" x2="${140 + 40 * i}" y2="${130 - 15 * (i + 1)}"/>`).join('')}</g>
  <path d="M104 92 L384 -6" stroke="#2a2530" stroke-width="4" stroke-linecap="round"/>
  <g stroke="#2a2530" stroke-width="3"><line x1="140" y1="78" x2="140" y2="115"/><line x1="380" y1="-4" x2="380" y2="25"/></g>
  <rect x="380" y="25" width="580" height="105" fill="#7d7560"/>
  <g>${Array.from({ length: 4 }, (_, r) => Array.from({ length: 13 }, (_, i) => `<rect x="${380 + i * 46 + (r % 2) * 22 - (r % 2 ? 22 : 0)}" y="${38 + r * 23}" width="42" height="19" rx="2" fill="${['#8f8468', '#9c916f', '#857a5e', '#6f6650'][(r + i) % 4]}"/>`).join('')).join('')}</g>
  <rect x="376" y="20" width="584" height="12" rx="2" fill="#9e9575"/>
  <g stroke="#2a2530" stroke-width="2"><line x1="400" y1="2" x2="960" y2="2"/>${Array.from({ length: 29 }, (_, i) => `<line x1="${400 + i * 20}" y1="0" x2="${400 + i * 20}" y2="20"/>`).join('')}</g>
</svg>`;

const person = (w: number, h: number, coat: string, hair: string, extra: string) => `<svg viewBox="0 0 ${w} ${h}">
  ${extra}
</svg>`;

/** The teacher leads, with a clipboard. */
export const teacher = person(40, 90, '', '', `
  <ellipse cx="20" cy="88" rx="12" ry="2.5" fill="#000" opacity=".15"/>
  <g fill="#2a2530"><rect x="12" y="58" width="7" height="30" rx="3"/><rect x="21" y="58" width="7" height="30" rx="3"/></g>
  <path d="M8 30 Q20 24 32 30 L33 62 H7 Z" fill="#8d4a6a"/>
  <rect x="26" y="38" width="12" height="16" fill="#f4efe6" stroke="#6b4226" stroke-width="1.5"/>
  <path d="M30 34 L34 44" stroke="#8d4a6a" stroke-width="6" stroke-linecap="round"/>
  <circle cx="20" cy="16" r="9" fill="#d9a77e"/><path d="M11 15 a9 9 0 0 1 18 -2 q-4 -6 -10 -5 q-6 1 -8 7 z" fill="#3a2a20"/>
  <path d="M16 30 L20 40 L24 30" stroke="#e8b04a" stroke-width="1.5" fill="none"/>`);

const pupil = (w: number, h: number, hairColour: string, skin: string) => person(w, h, '', '', `
  <ellipse cx="${w / 2}" cy="${h - 2}" rx="${w / 3}" ry="2" fill="#000" opacity=".15"/>
  <g fill="#2a2530"><rect x="${w / 2 - 6}" y="${h * 0.66}" width="5" height="${h * 0.32}" rx="2"/><rect x="${w / 2 + 1}" y="${h * 0.66}" width="5" height="${h * 0.32}" rx="2"/></g>
  <path d="M${w / 2 - 10} ${h * 0.36} Q${w / 2} ${h * 0.3} ${w / 2 + 10} ${h * 0.36} L${w / 2 + 10} ${h * 0.7} H${w / 2 - 10} Z" fill="#26386b"/>
  <rect x="${w / 2 - 14}" y="${h * 0.38}" width="7" height="${h * 0.24}" rx="2" fill="#e8b04a"/>
  <circle cx="${w / 2}" cy="${h * 0.22}" r="${w * 0.24}" fill="${skin}"/>
  <path d="M${w / 2 - w * 0.25} ${h * 0.2} a${w * 0.25} ${w * 0.24} 0 0 1 ${w * 0.5} 0 z" fill="${hairColour}"/>`);

export const pupilA = pupil(30, 64, '#6b4226', '#e9c6a5');
export const pupilB = pupil(30, 60, '#1d1d22', '#a8714a');

// ---------------------------------------------------------------- the playground and MUGA

const LIME = '#b6d23a', STEEL = '#9aa0a8';

export const playFlat = `<svg viewBox="0 0 1040 560">
  <rect width="1040" height="560" fill="#79b04c"/>
  <rect x="440" y="40" width="560" height="110" fill="#c7b98e"/>
  <g stroke="#f4efe6" stroke-width="3" fill="none" opacity=".8"><rect x="460" y="52" width="520" height="86"/><line x1="720" y1="52" x2="720" y2="138"/><circle cx="720" cy="95" r="22"/></g>
  <path d="M0 360 C200 330 420 380 620 350 S900 330 1040 350 L1040 372 C880 352 700 396 520 378 S180 350 0 382 Z" fill="#c9b78f"/>
  <g fill="#6b5a44" opacity=".55"><ellipse cx="190" cy="232" rx="110" ry="16"/><ellipse cx="405" cy="270" rx="60" ry="12"/><ellipse cx="190" cy="430" rx="40" ry="10"/><ellipse cx="315" cy="448" rx="44" ry="10"/></g>
  <g fill="#000" opacity=".12"><ellipse cx="790" cy="232" rx="150" ry="12"/></g>
</svg>`;

export const playBack = `<svg viewBox="0 0 960 200">
  <rect width="960" height="200" fill="#c9d3dc"/>
  <path d="M0 120 C160 96 320 110 480 92 S800 84 960 100 V200 H0 Z" fill="#8aa267"/>
  <path d="M0 150 C200 132 400 146 600 136 S860 130 960 140 V200 H0 Z" fill="#6f8f4f"/>
  <g fill="#4f7d3a"><circle cx="70" cy="140" r="46"/><circle cx="150" cy="130" r="40"/><circle cx="380" cy="140" r="36"/><circle cx="840" cy="136" r="40"/><circle cx="910" cy="146" r="34"/></g>
  <path d="M0 176 H960" stroke="#8a8270" stroke-width="10"/>
</svg>`;

/** The MUGA: a mesh-fenced court with a goal, a basketball hoop and floodlights. */
export const muga = `<svg viewBox="0 0 560 150">
  <defs><pattern id="mesh" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 0 H8 M0 0 V8" stroke="#2e6b4a" stroke-width="1"/></pattern></defs>
  ${[60, 280, 500].map((x) => `<rect x="${x}" y="0" width="5" height="150" fill="${STEEL}"/><rect x="${x - 14}" y="0" width="32" height="10" rx="2" fill="#e8e4da"/>`).join('')}
  <g stroke="#f4efe6" stroke-width="5" fill="none"><path d="M200 150 V100 H360 V150"/></g>
  <g stroke="#f4efe6" stroke-width="1" opacity=".6"><path d="M204 104 L356 146 M204 146 L356 104"/></g>
  <rect x="470" y="70" width="6" height="80" fill="#2a2530"/><rect x="452" y="60" width="44" height="28" fill="#f4efe6" stroke="#2a2530" stroke-width="2"/><circle cx="474" cy="94" r="8" fill="none" stroke="#e8743b" stroke-width="3"/>
  <rect x="0" y="72" width="560" height="78" fill="url(#mesh)"/>
  <rect x="0" y="70" width="560" height="4" fill="#1f4a33"/>
  ${Array.from({ length: 15 }, (_, i) => `<rect x="${i * 40}" y="70" width="3" height="80" fill="#1f4a33"/>`).join('')}
  <rect x="120" y="96" width="24" height="16" fill="#2f56a8"/><rect x="430" y="96" width="24" height="16" fill="#2f56a8"/>
</svg>`;

/** Two play towers with spire roofs, a bridge, a slide and a climbing net. */
export const playTower = `<svg viewBox="0 0 300 200">
  ${[40, 210].map((x) => `
    <polygon points="${x},40 ${x + 25},0 ${x + 50},40" fill="#2f4a3a"/><circle cx="${x + 25}" cy="0" r="4" fill="#e8743b"/>
    <rect x="${x}" y="40" width="6" height="160" fill="#2f4a3a"/><rect x="${x + 44}" y="40" width="6" height="160" fill="#2f4a3a"/>
    <rect x="${x}" y="100" width="50" height="8" fill="#e8b04a"/>
    <rect x="${x + 6}" y="70" width="38" height="30" fill="#e8a24a" opacity=".85"/>
    <g stroke="#2f4a3a" stroke-width="2">${[0, 1, 2, 3].map((i) => `<line x1="${x + 10 + i * 10}" y1="70" x2="${x + 10 + i * 10}" y2="100"/>`).join('')}</g>`).join('')}
  <rect x="90" y="100" width="120" height="8" fill="#e8b04a"/>
  <rect x="96" y="82" width="108" height="20" fill="#2f56a8"/>
  <path d="M40 108 L0 196 L14 200 L52 112 Z" fill="#c9cfd6"/>
  <g stroke="#2f56a8" stroke-width="2" fill="none">${[0, 1, 2, 3, 4].map((i) => `<line x1="${222 + i * 8}" y1="112" x2="${222 + i * 8}" y2="196"/>`).join('')}${[0, 1, 2, 3, 4, 5].map((i) => `<line x1="220" y1="${118 + i * 14}" x2="256" y2="${118 + i * 14}"/>`).join('')}</g>
  <rect x="130" y="108" width="40" height="92" rx="6" fill="#2a2530"/>
  <g fill="#e8743b">${[0, 1, 2, 3, 4].map((i) => `<circle cx="${140 + (i % 2) * 18}" cy="${122 + i * 16}" r="3"/>`).join('')}</g>
</svg>`;

/** The lime arched swing frame. Each seat is a `.seat` group, swung from its own pivot by the lever. */
export const swings = `<svg viewBox="0 0 260 170">
  <g fill="none" stroke="${LIME}" stroke-width="7" stroke-linecap="round">
    <path d="M10 170 C10 60 60 14 130 14 C200 14 250 60 250 170"/>
    <path d="M40 170 C44 80 80 30 130 30 C180 30 216 80 220 170"/>
  </g>
  <rect x="40" y="12" width="180" height="6" rx="3" fill="${STEEL}"/>
  <g class="seat seat-a"><g stroke="#6b6f7a" stroke-width="2"><line x1="80" y1="18" x2="74" y2="122"/><line x1="104" y1="18" x2="110" y2="122"/></g><rect x="68" y="120" width="48" height="8" rx="3" fill="#1d1d22"/></g>
  <g class="seat seat-b"><g stroke="#6b6f7a" stroke-width="2"><line x1="156" y1="18" x2="150" y2="122"/><line x1="180" y1="18" x2="186" y2="122"/></g><rect x="144" y="120" width="48" height="8" rx="3" fill="#1d1d22"/></g>
</svg>`;

/** The nest swing: an A-frame with a round basket, the `.basket` group, swung by the pull tab. */
export const basketSwing = `<svg viewBox="0 0 150 160">
  <g stroke="${STEEL}" stroke-width="6" stroke-linecap="round"><line x1="20" y1="160" x2="75" y2="12"/><line x1="130" y1="160" x2="75" y2="12"/></g>
  <rect x="60" y="8" width="30" height="8" rx="3" fill="#6b6f7a"/>
  <g class="basket">
    <g stroke="#6b6f7a" stroke-width="2"><line x1="75" y1="14" x2="46" y2="120"/><line x1="75" y1="14" x2="104" y2="120"/><line x1="75" y1="14" x2="75" y2="118"/></g>
    <ellipse cx="75" cy="124" rx="34" ry="9" fill="#1d1d22"/>
    <ellipse cx="75" cy="122" rx="28" ry="5" fill="none" stroke="#e8743b" stroke-width="2" stroke-dasharray="4 3"/>
  </g>
</svg>`;

/** The zip line: a tall post, a low post and the cable between them. */
export const zipLine = `<svg viewBox="0 0 500 140">
  <rect x="14" y="0" width="10" height="140" fill="${STEEL}"/><rect x="476" y="56" width="10" height="84" fill="${STEEL}"/>
  <rect x="6" y="120" width="26" height="20" fill="#8a7a5a"/><rect x="468" y="120" width="26" height="20" fill="#8a7a5a"/>
  <path d="M19 8 Q250 40 481 62" stroke="#2a2530" stroke-width="2.5" fill="none"/>
</svg>`;

/** A child on the zip-line seat, hanging from its trolley (the trolley is the top of the piece). */
export const zipRider = `<svg viewBox="0 0 40 74">
  <rect x="14" y="0" width="12" height="7" rx="2" fill="#2a2530"/>
  <line x1="20" y1="6" x2="20" y2="52" stroke="#6b6f7a" stroke-width="2"/>
  <ellipse cx="20" cy="56" rx="10" ry="4" fill="#e8743b"/>
  <path d="M14 55 L11 70 M26 55 L29 70" stroke="#2a2530" stroke-width="5" stroke-linecap="round"/>
  <path d="M12 38 Q20 32 28 38 L28 55 H12 Z" fill="#b5352c"/>
  <path d="M13 40 L20 20 M27 40 L20 20" stroke="#b5352c" stroke-width="5" stroke-linecap="round"/>
  <circle cx="20" cy="28" r="7" fill="#e9c6a5"/><path d="M13 27 a7 7 0 0 1 14 0 z" fill="#e8b04a"/>
</svg>`;

const springer = (body: string) => `<svg viewBox="0 0 70 80">
  <ellipse cx="35" cy="78" rx="24" ry="3" fill="#5a4a3a" opacity=".5"/>
  <g class="spring-body">
    <path d="M28 78 ${[0, 1, 2, 3, 4].map((i) => `L42 ${72 - i * 6} L28 ${69 - i * 6}`).join(' ')}" stroke="#e8a24a" stroke-width="4" fill="none"/>
    ${body}
  </g>
</svg>`;

export const springHorse = springer(`<path d="M10 40 H50 Q60 40 60 30 L56 16 Q50 10 46 16 L48 28 H14 Z" fill="#c9cfd6"/><circle cx="52" cy="18" r="2" fill="#1d1d22"/><rect x="22" y="30" width="18" height="10" rx="2" fill="#2a2530"/><path d="M48 22 h10" stroke="#e8743b" stroke-width="3"/>`);
export const springChair = springer(`<path d="M8 42 Q6 20 16 14 L22 26 H48 L54 14 Q64 20 62 42 Z" fill="#c4473a"/><rect x="20" y="28" width="30" height="12" rx="2" fill="#1d1d22"/><g fill="#e8b04a"><circle cx="16" cy="12" r="3"/><circle cx="54" cy="12" r="3"/></g>`);

export const bench = `<svg viewBox="0 0 110 70">
  <rect x="0" y="12" width="110" height="10" rx="2" fill="#8a5a3a"/><rect x="0" y="26" width="110" height="10" rx="2" fill="#7b4a2c"/>
  <rect x="0" y="40" width="110" height="10" rx="2" fill="#8a5a3a"/>
  <g fill="#5e3720"><rect x="8" y="12" width="10" height="58"/><rect x="92" y="12" width="10" height="58"/></g>
</svg>`;
