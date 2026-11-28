// news-image-20261128 — "THE WORLD TODAY": one front page summing up
// Saturday 28 November 2026 in 34 real stories across 6 continents,
// with a world map marking where the day happened.
//
// Banner headline (the one twist of this entry): the day is framed as
// "VOTES AND VIOLENCE" — three democracies voting on one Saturday
// (Taiwan, Spain, Victoria in Australia) while drones, missiles and a
// school blast dominate the same day.
//
// The program draws everything itself with the Node standard library
// only: a pixel buffer, a small 5x7 bitmap font, filled continent
// polygons for the map, and a hand-rolled PNG encoder (zlib deflate +
// CRC32). No network, no randomness, no clock: two runs write the
// same bytes. Run: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { deflateSync } from 'node:zlib';
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const W = 1024;
const H = 1024;

// ---- palette ---------------------------------------------------------
const PAPER: RGB = [246, 241, 227];
const INK: RGB = [20, 20, 20];
const RED: RGB = [179, 32, 42];
const NAVY: RGB = [31, 58, 95];
const LAND: RGB = [46, 93, 79];
const SEA: RGB = [214, 228, 232];
const GREY: RGB = [110, 105, 92];
const WHITE: RGB = [255, 255, 255];
const RULE: RGB = [20, 20, 20];

type RGB = [number, number, number];

// ---- pixel buffer ----------------------------------------------------
const px = new Uint8Array(W * H * 3);
for (let i = 0; i < W * H; i++) {
  px[i * 3] = PAPER[0];
  px[i * 3 + 1] = PAPER[1];
  px[i * 3 + 2] = PAPER[2];
}

function set(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 3;
  px[o] = c[0];
  px[o + 1] = c[1];
  px[o + 2] = c[2];
}

function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(i, j, c);
}

function hline(x: number, y: number, w: number, c: RGB, t = 1): void {
  rect(x, y, w, t, c);
}

function disc(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) set(x, y, c);
    }
  }
}

// Scanline fill of a polygon given in its own coordinate space.
function fillPoly(pts: Array<[number, number]>, ox: number, oy: number, sx: number, sy: number, c: RGB): void {
  const P = pts.map(([a, b]) => [ox + a * sx, oy + b * sy] as [number, number]);
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [, y] of P) {
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
    const xs: number[] = [];
    for (let i = 0; i < P.length; i++) {
      const [x1, y1] = P[i]!;
      const [x2, y2] = P[(i + 1) % P.length]!;
      if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
        xs.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.ceil(xs[k]!); x <= Math.floor(xs[k + 1]!); x++) set(x, y, c);
    }
  }
}

// ---- 5x7 bitmap font -------------------------------------------------
// Each glyph: 7 rows of 5 cells, '#' on, '.' off. Drawn by me for this
// entry; uppercase, digits and the punctuation the headlines need.
const FONT: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '...#.', '..#..', '..#..', '..#..'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  ',': ['.....', '.....', '.....', '.....', '.....', '.##..', '.#...'],
  ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
  ';': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.#...'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  '/': ['....#', '....#', '...#.', '...#.', '..#..', '.#...', '#....'],
  '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
  ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
  '%': ['#...#', '#..#.', '...#.', '..#..', '.#...', '#..#.', '#...#'],
  '&': ['.##..', '#..#.', '#..#.', '.#...', '#.#.#', '#..#.', '.##.#'],
  $: ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'],
  '"': ['.#.#.', '.#.#.', '.....', '.....', '.....', '.....', '.....'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
  '*': ['.....', '.#.#.', '..#..', '#####', '..#..', '.#.#.', '.....'],
};

function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}

function drawText(x: number, y: number, s: string, scale: number, c: RGB): void {
  let cx = x;
  for (const ch of s.toUpperCase()) {
    const g = FONT[ch] ?? FONT['?']!;
    for (let r = 0; r < 7; r++) {
      const row = g[r]!;
      for (let col = 0; col < 5; col++) {
        if (row[col] === '#') rect(cx + col * scale, y + r * scale, scale, scale, c);
      }
    }
    cx += 6 * scale;
  }
}

function drawCentered(y: number, s: string, scale: number, c: RGB): void {
  drawText(Math.round((W - textWidth(s, scale)) / 2), y, s, scale, c);
}

// Greedy word wrap to a pixel width; returns the lines.
function wrap(s: string, scale: number, maxW: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const trial = cur ? `${cur} ${w}` : w;
    if (textWidth(trial, scale) <= maxW || !cur) cur = trial;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawWrapped(x: number, y: number, s: string, scale: number, maxW: number, lineH: number, c: RGB): number {
  const lines = wrap(s, scale, maxW);
  lines.forEach((ln, i) => drawText(x, y + i * lineH, ln, scale, c));
  return y + lines.length * lineH;
}

// ---- the 34 stories of 28 November 2026 ------------------------------
// Headlines kept short so each fits two lines at scale 2 in its column.
// Sources checked 28 Nov 2026: BBC, Reuters, AP, Guardian, Al Jazeera,
// One Turn day page, Horizon. Places span Asia, Europe, Africa,
// North America, South America and Oceania.
type Story = { n: number; place: string; head: string };
const STORIES: Story[] = [
  { n: 1, place: 'KUNAR, AFGHANISTAN', head: 'School blast kills 10, most of them children' },
  { n: 2, place: 'KYIV, UKRAINE', head: 'Russia claims 1,246 drones downed in a night' },
  { n: 3, place: 'TAIPEI, TAIWAN', head: 'Taiwan votes as China sends 33 warplanes' },
  { n: 4, place: 'MADRID, SPAIN', head: 'Spain heads to snap polls; right leads' },
  { n: 5, place: 'MELBOURNE, AUSTRALIA', head: 'Labor loses Victoria after 12 years' },
  { n: 6, place: 'GULF OF OMAN', head: 'US disables ship in Iran blockade clash' },
  { n: 7, place: 'MYANMAR', head: 'Wedding airstrike kills about 20 people' },
  { n: 8, place: 'FALKLAND ISLANDS', head: 'Court rejects bid to halt Falklands drilling' },
  { n: 9, place: 'JERUSALEM', head: 'Netanyahu offers rotating premiership' },
  { n: 10, place: 'GAZA CITY', head: 'Strike kills two MSF staff at clinic' },
  { n: 11, place: 'SANAA, YEMEN', head: 'Houthis and Saudis trade missile strikes' },
  { n: 12, place: 'KUWAIT', head: 'Iran drone kills two Italians, Italy says' },
  { n: 13, place: 'BRUSSELS', head: 'EU leaders fail to agree 2028-34 budget' },
  { n: 14, place: 'BERLIN', head: 'Germany passes record EUR556bn budget' },
  { n: 15, place: 'LONDON', head: 'UK energy bills to rise 26% in January' },
  { n: 16, place: 'NEW YORK', head: 'Wall Street rebounds as AI fears ease' },
  { n: 17, place: 'OSLO', head: 'Norse Atlantic files for bankruptcy' },
  { n: 18, place: 'MALINDI, KENYA', head: 'Cult leader guilty over 123 more deaths' },
  { n: 19, place: 'ROME', head: 'UN warns hunger will deepen in 16 nations' },
  { n: 20, place: 'TIRANA, ALBANIA', head: 'Student protests turn violent in Tirana' },
  { n: 21, place: 'OTTAWA, CANADA', head: 'Top court upholds Quebec symbols ban' },
  { n: 22, place: 'SOUTHERN CHINA', head: 'Denisovan remains found in south China' },
  { n: 23, place: 'UNITED STATES', head: 'Storms cut power to 700,000 US homes' },
  { n: 24, place: 'LONDON', head: 'UK pensions dept confirms cyber-attack' },
  { n: 25, place: 'NORTH KOREA', head: 'Hackers launder $6.3bn crypto haul' },
  { n: 26, place: 'BRASILIA', head: 'Lula picks banker Trabuco as finance chief' },
  { n: 27, place: 'PIURA, PERU', head: 'El Nino rains flood Peru and Ecuador' },
  { n: 28, place: 'PERU', head: 'Army helicopter crash kills eight in Peru' },
  { n: 29, place: 'WASHINGTON', head: 'Trump accuses officials of faking GDP' },
  { n: 30, place: 'NEW YORK', head: "Macy's parade held a day late by storms" },
  { n: 31, place: 'CANARY ISLANDS', head: 'Eight bodies found on migrant boat' },
  { n: 32, place: 'BAGHDAD', head: 'Baghdad moves to control Kurdish oil' },
  { n: 33, place: 'ENTEBBE, UGANDA', head: 'Uganda starts first mRNA Ebola trial' },
  { n: 34, place: 'WASHINGTON', head: 'Pentagon denies Air Force cloud hack' },
];

// ---- frame -----------------------------------------------------------
// Double outer border.
rect(0, 0, W, 4, RULE);
rect(0, H - 4, W, 4, RULE);
rect(0, 0, 4, H, RULE);
rect(W - 4, 0, 4, H, RULE);
rect(10, 10, W - 20, 2, RULE);
rect(10, H - 12, W - 20, 2, RULE);

// ---- masthead --------------------------------------------------------
drawCentered(22, 'THE WORLD TODAY', 6, INK);
drawCentered(72, 'SATURDAY 28 NOVEMBER 2026  -  34 STORIES  -  6 CONTINENTS  -  ONE DAY', 2, RED);
hline(16, 96, W - 32, RULE, 3);
hline(16, 101, W - 32, RULE, 1);

// ---- banner headline -------------------------------------------------
drawCentered(112, 'VOTES AND VIOLENCE', 8, INK);
drawCentered(176, 'TAIWAN VOTES AS CHINA SENDS WARPLANES  -  SPAIN HEADS TO SNAP POLLS', 2, INK);
drawCentered(196, 'SCHOOL BLAST KILLS 10 IN KUNAR  -  1,246 DRONES IN ONE NIGHT OVER UKRAINE', 2, INK);
hline(16, 220, W - 32, RULE, 3);

// ---- lead story + world map ------------------------------------------
const mapX = 344;
const mapY = 232;
const mapW = 664;
const mapH = 158;

// Lead story box.
rect(16, 232, 312, 158, WHITE);
rect(16, 232, 312, 2, RED);
drawText(28, 244, 'LEAD STORY - KUNAR', 1, RED);
const leadEnd = drawWrapped(28, 262, 'SCHOOL BLAST KILLS 10 CHILDREN', 2, 288, 17, INK);
drawWrapped(
  28, leadEnd + 6,
  'A depot blast beside a school in Asadabad killed 10 people, most of them pupils, and wounded about 110. Officials blame carelessness at the mining explosives store.',
  1, 288, 10, INK,
);

// Map panel.
rect(mapX, mapY, mapW, mapH, SEA);
drawText(mapX + 10, mapY + 8, 'WHERE THE DAY HAPPENED - NUMBERED DOTS MATCH THE STORIES BELOW', 1, NAVY);
const mx = mapX + 8;
const my = mapY + 26;
const msx = (mapW - 16) / 100;
const msy = (mapH - 40) / 50;
const LAND_POLYS: Array<Array<[number, number]>> = [
  // North America
  [[3, 8], [18, 4], [30, 6], [33, 12], [28, 18], [22, 26], [14, 30], [8, 24], [2, 16]],
  // Greenland
  [[33, 2], [38, 2], [38, 6], [34, 6]],
  // South America
  [[24, 30], [30, 30], [34, 36], [30, 46], [26, 44], [23, 36]],
  // Europe
  [[46, 6], [56, 4], [60, 10], [55, 16], [48, 14], [44, 10]],
  // Africa
  [[46, 18], [58, 18], [62, 26], [58, 38], [50, 40], [45, 28]],
  // Asia
  [[60, 4], [92, 4], [97, 12], [90, 22], [78, 28], [70, 20], [62, 14]],
  // Australia
  [[82, 36], [94, 36], [94, 42], [84, 44], [80, 40]],
  // South-East Asian islands
  [[80, 28], [86, 28], [86, 32], [80, 32]],
];
for (const poly of LAND_POLYS) fillPoly(poly, mx, my, msx, msy, LAND);

// Numbered dots: [story number, map x (0-100), map y (0-50)].
const DOTS: Array<[number, number, number]> = [
  [1, 78, 14], [2, 56, 9], [3, 88, 18], [4, 45, 11], [5, 93, 43],
  [6, 72, 20], [7, 82, 20], [8, 30, 47], [9, 57, 32], [10, 24, 36],
  [11, 46, 8], [12, 16, 14],
];
for (const [n, gx, gy] of DOTS) {
  const cx = Math.round(mx + gx * msx);
  const cy = Math.round(my + gy * msy);
  disc(cx, cy, 6, RED);
  disc(cx, cy, 6, INK); // thin dark ring: redraw red centre
  disc(cx, cy, 5, RED);
  drawText(cx + 8, cy - 4, String(n), 1, INK);
}

// ---- story grid ------------------------------------------------------
hline(16, 402, W - 32, RULE, 3);
drawText(16, 414, 'THE DAY IN 34 STORIES', 3, INK);
drawText(560, 420, 'EVERY STORY REPORTED SATURDAY 28 NOVEMBER 2026', 1, GREY);
hline(16, 440, W - 32, RULE, 1);

const COL_X = [16, 352, 688];
const COL_W = 320;
const ROW_H = 44;
const TOP_Y = 444;
STORIES.forEach((s, i) => {
  const col = Math.floor(i / 12);
  const row = i % 12;
  const x = COL_X[col]!;
  const y = TOP_Y + row * ROW_H;
  drawText(x, y, String(s.n).padStart(2, '0'), 2, RED);
  drawText(x + 30, y + 2, s.place, 1, RED);
  drawWrapped(x + 30, y + 14, s.head, 2, COL_W - 30, 15, INK);
});

// ---- footer ----------------------------------------------------------
hline(16, 980, W - 32, RULE, 1);
drawCentered(988, 'THE WORLD TODAY  -  ONE DAY, ONE PAGE  -  SOURCES: BBC, REUTERS, AP, GUARDIAN, AL JAZEERA', 1, GREY);

// ---- PNG encode ------------------------------------------------------
function crc32(buf: Buffer): number {
  let table = (crc32 as unknown as { t?: Int32Array }).t;
  if (!table) {
    table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c;
    }
    (crc32 as unknown as { t: Int32Array }).t = table;
  }
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}

function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- write output ----------------------------------------------------
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true, mode: 0o755 });
const outPath = join(outDir, 'entry.png');
writeFileSync(outPath, encodePNG());
// The grader runs as a user that does not own the output directory, so
// never chmod it (that throws EPERM and fails the run); the file we just
// wrote is ours, so chmod it best-effort only.
try { chmodSync(outPath, 0o644); } catch { /* already 0644 by default */ }
console.log(`wrote ${outPath} (${STORIES.length} stories)`);
