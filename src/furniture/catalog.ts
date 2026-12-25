import type { Item } from '../types';

/**
 * seat: tucks under tops and the bar overhang. top: seats can tuck under it. rug: never collides.
 * art: hangs flat on a wall and keeps its proportions. mounted: hangs flat on a wall.
 * soft: may lie on sofas, chairs, benches and beds.
 */
export type Role = 'seat' | 'top' | 'rug' | 'art' | 'mounted' | 'soft';

export interface CatalogEntry {
  name: string;
  w: number;
  d: number;
  h: number;
  color: string;
  role?: Role;
  /** Set for pieces that hang on a wall: height of the underside off the floor. */
  z?: number;
  /** Gives light at night: how high the bulb is, as a share of the height, and how strong, up to 1. */
  bulb?: { height: number; strength: number };
}

const e = (name: string, w: number, d: number, h: number, color: string, role?: Role): CatalogEntry =>
  ({ name, w, d, h, color, role });

const art = (name: string, w: number, h: number, z: number, color = '#312723'): CatalogEntry =>
  ({ ...e(name, w, 1.3, h, color, 'art'), z });

export const CATALOG: Record<string, CatalogEntry> = {
  sofa: e('Ceni sofa', 83, 35, 31, '#8b8f93'),
  bed: e('Queen bed', 62, 83, 40, '#e9e6e0'),
  rug: e('Rug', 108, 72, 0.5, '#6f8799', 'rug'),
  vintage: e('Vintage rug', 96, 60, 0.5, '#536b7d', 'rug'),
  striped: e('Offset stripe rug', 96, 60, 0.5, '#a6432e', 'rug'),
  jute: e('Jute rug', 60, 30, 0.5, '#c39a68', 'rug'),
  dining: e('Dining table', 28, 44, 29, '#a9774a', 'top'),
  chair: e('Dining chair', 17, 18, 32, '#3c4246', 'seat'),
  stool: e('Bar stool', 15, 15, 26, '#a9774a', 'seat'),
  counterstool: e('Leather counter stool', 20, 20, 33, '#80604a', 'seat'),
  desk: e('Desk', 40, 20, 29, '#a9774a', 'top'),
  dchair: e('Desk chair', 20, 20, 33, '#4b565e', 'seat'),
  piano: e('Electric piano', 52, 12, 32, '#23272a', 'top'),
  pstool: e('Piano stool', 18, 13, 19, '#23272a', 'seat'),
  tv: e('TV and console', 58, 16, 20, '#a9774a'),
  side: e('Slim side table', 8, 38, 24, '#a9774a'),
  pedestal: e('Brass pedestal table', 13, 13, 24, '#b08d4c'),
  cubby: e('Five-cubby oak bookcase', 35, 12, 25, '#e3ac77'),
  paperlamp: e('Paper table lamp', 13, 13, 12.5, '#8a4f2c'),
  'marble-lamp': { ...e('Marble dome lamp', 9.5, 9.5, 12, '#eb9a1c'), bulb: { height: 0.78, strength: 0.6 } },
  winerack: e('Oak wine rack', 16.75, 12.5, 15, '#c39661'),
  lamp: e('Floor lamp', 12, 12, 60, '#e2ab58'),
  tablelamp: e('Table lamp', 10, 10, 18, '#4f6b73'),
  litter: e('Litter box', 14, 22, 7, '#9aa3a8'),
  plant: e('Plant', 14, 14, 30, '#4f7d4c'),
  vine: { ...e('Hanging vine', 7, 6, 82, '#5d8f4a', 'mounted'), z: 8 },
  reading: e('Reading chair', 29, 30, 31, '#6f8799'),
  safari: e('Leather safari chair', 29, 31, 31, '#b5692d'),
  sledchair: e('Teak lounge chair', 31, 34, 33, '#d8d0bd'),
  sledottoman: e('Teak-framed footstool', 25, 21, 16, '#d8d0bd'),
  bench: e('Bench', 40, 15, 18, '#a9774a'),
  woodbench: e('Wood shelf bench', 36, 11, 18, '#c48a4c'),
  librarybench: e('Velvet library bench', 84, 15, 18, '#6e1f30'),
  pillow: e('Throw pillow', 14, 6, 13, '#5f7889', 'soft'),
  throw: { ...e('Bed throw', 64, 24, 12, '#6f7350', 'soft'), z: 14.5 },
  bookpile: e('Pile of books', 9.5, 7, 5, '#c9a15f'),
  archmirror: e('Arched mirror', 18, 2, 72, '#a9774a'),
  olive: e('Olive branches', 12, 12, 42, '#d8cbb8'),
  shoebench: e('Shoe cubby bench', 40, 13, 20, '#b08256'),
  mirror: e('Standing mirror', 20, 4, 66, '#a9774a'),
  rack: e('Coat rack', 30, 14, 64, '#23272a'),
  etable: e('Entry table', 28, 10, 31, '#c4b5a5'),
  night: e('Nightstand', 18, 16, 24, '#a9774a'),
  dresser: e('Dresser', 48, 18, 34, '#e9e6e0'),
  shelf: e('Bookshelf', 30, 12, 72, '#a9774a'),
  lowshelf: e('Low Danish bookshelf', 84, 12, 23.5, '#d6a56c'),
  wallshelf: { ...e('Floating bookshelf', 32, 8, 11, '#d6a56c', 'mounted'), z: 54 },
  openshelf: { ...e('Open-ended floating shelf', 32, 8, 11, '#d6a56c', 'mounted'), z: 54 },
  plantshelf: { ...e('Trailing plant shelf', 40, 8, 17, '#b08256', 'mounted'), z: 76 },
  boxshelf: { ...e('Storage box shelf', 40, 8, 11, '#b08256', 'mounted'), z: 62 },
  hookrail: { ...e('Coat hook rail', 38, 6, 31, '#b08256', 'mounted'), z: 27 },
  round: e('Round table', 36, 36, 29, '#be9164', 'top'),
  ottoman: e('Ottoman', 24, 20, 17, '#909d8c'),
  coffee: e('Coffee table', 40, 20, 16, '#a9774a'),
  electric: { ...e('Electric guitar', 13, 4, 39, '#c8453b'), z: 44 },
  acoustic: { ...e('Acoustic guitar', 16, 6, 41, '#17181a'), z: 44 },
  picture: art('Framed picture', 30, 24, 48),
  lounge: e('Tub armchair', 29, 30, 31, '#e8dfd0'),
  pouf: e('Leather pouf', 20, 20, 14, '#a9622f'),
  recordconsole: e('Record cabinet', 78, 15, 23.5, '#8a5f42'),
  turntable: e('Record player', 17, 14, 5, '#8a5f42'),
  recordledge: { ...e('Album ledge', 56, 4, 13, '#8a5f42', 'mounted'), z: 46 },
  walltv: { ...e('Wall-mounted TV', 48, 2.5, 27.5, '#191a1d', 'mounted'), z: 30 },
  cornershelf: { ...e('Corner library shelves', 56, 15, 58, '#8a5f42', 'mounted'), z: 36 },
  sconce: { ...e('Bedside wall light', 6, 9, 12, '#b8924f', 'mounted'), z: 46 },
  catcabinet: e('Litter box cabinet', 26, 17, 23.5, '#8a5f42'),
  figtree: e('Fiddle-leaf fig', 24, 24, 68, '#55803f'),
  pothos: e('Trailing pothos', 10, 10, 10, '#5d8f4a'),
  hoya: { ...e('Hanging hoya', 7, 6, 82, '#4c7a50', 'mounted'), z: 8 },
  fern: e('Boston fern', 13, 13, 12, '#5f9a45'),
  calathea: e('Calathea', 10, 10, 13, '#5c8f58'),
  peperomia: e('Ripple peperomia', 9, 9, 9, '#4a7450'),
  palm: e('Parlor palm', 30, 30, 38, '#4f8a48'),
  moneytree: e('Money tree', 32, 32, 64, '#4c8a44'),
  basket: e('Blanket basket', 15, 15, 16, '#6f7350'),
  boxbed: e('Curtained alcove bed', 62, 84, 90, '#a8532f'),
  desklibrary: e('Library desk', 41, 22, 90, '#8a5f42', 'top'),
  librarycase: e('Tall library bookcase', 41, 12, 90, '#8a5f42'),
  banquette: e('Dining banquette', 48, 19, 34, '#4f6350', 'seat'),
  columntable: e('Two-column dining table', 46, 28, 29, '#8a5f42', 'top'),
  railchair: e('Curved-back dining chair', 18, 19, 30, '#a8532f', 'seat'),
  amp: e('Guitar amplifier', 19, 10, 18, '#2b2723'),
  slatscreen: e('Slatted room divider', 36, 2.5, 80, '#8a5f42'),
  gallery: { ...e('Gallery wall', 74, 1, 38, '#8a5f42', 'mounted'), z: 44 },
  wallpanel: { ...e('Half-height wall paneling', 82, 1.4, 34, '#4f6350', 'mounted'), z: 4 },
  walllibrary: e('Open floor-to-ceiling bookcase', 62, 15, 95.8, '#8a5f42'),
  halflibrary: e('Open half-height bookcase', 62, 15, 48, '#8a5f42'),
  readingnook: e('Built-in reading nook', 43, 26, 92, '#b5512f'),
  lantern: { ...e('Paper lantern', 20, 20, 23, '#3b2b20'), z: 73 },
  pebble: e('Pebble coffee table', 46, 26, 15, '#8a5f42'),
  drape: { ...e('Linen curtain panel', 12, 4, 92, '#d9cbb3', 'mounted'), z: 1 },
  box: e('Custom box', 24, 24, 24, '#b9bfc2'),
};

/**
 * Plants that are toxic to cats. They are not offered anywhere, but stay in the catalog so that older layout files can
 * still be opened.
 */
const TOXIC = new Set(['vine', 'pothos', 'figtree']);
export const isToxic = (i: Pick<Item, 'type'>) => TOXIC.has(i.type);

/** The types that can be added to a layout. */
export const OFFERED = Object.keys(CATALOG).filter((type) => !isToxic({ type }));

/** Bulb height and strength for pieces that give light at night. Small lamps are dimmer. */
export function bulbOf({ type, h }: Pick<Item, 'type' | 'h'>) {
  const bulb = CATALOG[type]?.bulb;
  if (bulb) return { height: h * bulb.height, strength: bulb.strength };
  if (type === 'lamp') return { height: h - 7, strength: 1 };
  if (type === 'tablelamp') return { height: h * 0.72, strength: Math.min(1, h / 18) };
  if (type === 'paperlamp') return { height: h * 0.6, strength: 0.6 };
  if (type === 'lantern') return { height: h * 0.33, strength: 1 };
  if (type === 'boxbed') return { height: h * 0.62, strength: 0.45 };
  if (type === 'desklibrary') return { height: h * 0.5, strength: 0.3 };
  if (type === 'readingnook') return { height: h * 0.5, strength: 0.4 };
  if (type === 'walllibrary') return { height: h * 0.48, strength: 0.35 };
  if (type === 'sconce') return { height: h * 0.72, strength: 0.4 };
}

/** Thickness of a floating shelf's board. Its height also counts the books on it. */
export const shelfBoard = (h: number) => Math.min(1.5, h / 4);

/** Whether one piece stands on a floating shelf's board, beside the books. */
export const standsOnShelf = (i: Item, shelf: Item) =>
  roleOf(shelf) === 'mounted' && Math.abs((i.z ?? 0) - (shelf.z ?? 0) - shelfBoard(shelf.h)) < 0.05;

const SOFT_UNDER = new Set(['sofa', 'bed', 'boxbed', 'banquette', 'readingnook', 'reading', 'lounge', 'safari', 'sledchair', 'bench', 'woodbench', 'shoebench', 'librarybench']);

/** Whether one of two pieces is a pillow or throw lying on the other. */
export const liesOn = (a: Pick<Item, 'type'>, b: Pick<Item, 'type'>) =>
  (roleOf(a) === 'soft' && SOFT_UNDER.has(b.type)) || (roleOf(b) === 'soft' && SOFT_UNDER.has(a.type));

export const roleOf = (i: Pick<Item, 'type'>): Role | undefined => CATALOG[i.type]?.role;

/** Pieces that slide along walls rather than across the floor. */
export const hangs = (i: Pick<Item, 'type'>) => roleOf(i) === 'art' || roleOf(i) === 'mounted';

const FLAT_TOPS = new Set(['cubby', 'shelf', 'lowshelf', 'halflibrary', 'recordconsole', 'catcabinet', 'dining', 'columntable', 'round', 'coffee',
  'pebble', 'side', 'pedestal', 'etable', 'desk', 'night', 'dresser', 'box', 'bench', 'woodbench', 'shoebench', 'librarybench', 'stool', 'pstool', 'piano', 'tv']);

/** Pieces with a flat top to put things on. */
export const holdsThings = (i: Pick<Item, 'type'>) => FLAT_TOPS.has(i.type);

const SMALL = new Set(['bookpile', 'tablelamp', 'paperlamp', 'marble-lamp', 'winerack', 'pothos', 'plant', 'fern', 'calathea', 'peperomia', 'palm', 'olive', 'turntable']);

/** Small pieces that go on top of furniture as readily as on the floor. */
export const isSmall = (i: Pick<Item, 'type'>) => SMALL.has(i.type);

/** What a piece can do besides standing on the floor. */
export interface Abilities {
  /** Things can be put on top. */
  flatTop?: boolean;
  /** Goes on top of furniture as readily as on the floor. */
  small?: boolean;
  /** Pillows and throws may lie on it. */
  soft?: boolean;
}

/** Adds an object that is not built in, or replaces it when its file changed. */
export function addToCatalog(type: string, entry: CatalogEntry, { flatTop, small, soft }: Abilities) {
  CATALOG[type] = entry;
  if (!OFFERED.includes(type)) OFFERED.push(type);
  for (const [all, on] of [[FLAT_TOPS, flatTop], [SMALL, small], [SOFT_UNDER, soft]] as const) {
    if (on) all.add(type);
    else all.delete(type);
  }
}

export function newItem(type: string, x: number, y: number): Item {
  const { name, w, d, h, z, color } = CATALOG[type] ?? { ...CATALOG.box, name: type };
  return { type, name, x, y, rot: 0, w, d, h, ...(z === undefined ? {} : { z }), color };
}
