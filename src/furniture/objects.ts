import type { Item } from '../types';
import { CATALOG, isToxic, newItem, OFFERED } from './catalog';
import { kindOf, wordsFor } from './words';

/** What each piece is, in the order the object library shows them. */
export const CATEGORIES: Record<string, string[]> = {
  Seating: ['sofa', 'chair', 'stool', 'counterstool', 'dchair', 'pstool', 'reading', 'safari', 'lounge', 'sledchair', 'sledottoman', 'pouf', 'ottoman', 'bench',
    'woodbench', 'shoebench', 'librarybench', 'banquette', 'railchair', 'readingnook'],
  Tables: ['dining', 'round', 'columntable', 'coffee', 'pebble', 'side', 'pedestal', 'etable', 'night', 'desk', 'desklibrary'],
  Beds: ['bed', 'boxbed'],
  Storage: ['cubby', 'shelf', 'lowshelf', 'librarycase', 'walllibrary', 'halflibrary', 'cornershelf', 'wallshelf', 'openshelf',
    'plantshelf', 'boxshelf', 'dresser', 'rack', 'hookrail', 'winerack', 'basket', 'catcabinet'],
  Lighting: ['lamp', 'tablelamp', 'paperlamp', 'marble-lamp', 'sconce', 'lantern'],
  Textiles: ['rug', 'vintage', 'striped', 'jute', 'pillow', 'throw', 'drape'],
  Walls: ['picture', 'gallery', 'mirror',
    'archmirror', 'wallpanel', 'slatscreen'],
  Decor: ['plant', 'vine', 'olive', 'figtree', 'pothos', 'hoya', 'fern', 'calathea', 'peperomia', 'palm', 'moneytree', 'bookpile'],
  'Music & TV': ['piano', 'electric', 'acoustic', 'amp', 'recordconsole', 'turntable', 'recordledge', 'tv', 'walltv'],
  Other: ['litter', 'box'],
};

const categories = new Map(Object.entries(CATEGORIES).flatMap(([category, types]) => types.map((type) => [type, category])));
/** Lists an object that is not built in. */
export const addToCategory = (type: string, category: string) => { categories.set(type, category); };
export const categoryOf = (type: string) => categories.get(type) ?? 'Other';

/** One kind of object, however many of it there are. */
export interface Entry {
  /** The one to add. */
  item: Item;
  category: string;
  /** Where they are in the layout. Empty when there are none. */
  placed: number[];
  /** Set when `item` was deleted from the layout, so adding it brings it back. */
  deleted?: Item;
}

/** Sizes this close count as the same object: the smaller is at least this share of the larger. */
const CLOSE = 0.75;
const close = (a: number, b: number) => Math.min(a, b) >= CLOSE * Math.max(a, b);
/** Compares footprints either way around, since a rug may be drawn lengthwise or crosswise. */
const closeInSize = (a: Item, b: Item) => close(a.h, b.h) &&
  close(Math.min(a.w, a.d), Math.min(b.w, b.d)) && close(Math.max(a.w, a.d), Math.max(b.w, b.d));

/** Whether an object matches every word of a search. Also knows other words for things, like "couch". */
function matches({ type, name, color }: Item, search: string) {
  const text = [name, type, CATALOG[type]?.name, categoryOf(type), color, ...wordsFor(type)].join(' ').toLowerCase();
  return search.toLowerCase().split(/\s+/).filter(Boolean)
    .every((word) => text.includes(word) || text.includes(word.replace(/s$/, '')) || kindOf(word) === type);
}

/**
 * Every object that matches a search: the catalog, the layout and what was deleted from it. Pieces of
 * the same model and color share one entry when they have the same name or nearly the same size. The
 * search goes first, so looking for one of them by its own name finds just that one.
 */
export function findObjects(items: readonly Item[], deleted: readonly Item[], search = ''): Entry[] {
  const pieces: Omit<Entry, 'category'>[] = [
    ...OFFERED.map((type) => ({ item: newItem(type, 0, 0), placed: [] })),
    ...items.map((item, index) => ({ item, placed: [index] })),
    ...deleted.map((item) => ({ item, placed: [], deleted: item })),
  ].filter(({ item }) => !isToxic(item) && matches(item, search));

  const groups: (typeof pieces)[] = [];
  for (const piece of pieces) {
    const { item } = piece;
    const group = groups.find(([first, ...rest]) =>
      first.item.type === item.type && first.item.color.toLowerCase() === item.color.toLowerCase() &&
      (closeInSize(first.item, item) || [first, ...rest].some((other) => other.item.name === item.name)));
    if (group) group.push(piece);
    else groups.push([piece]);
  }

  const order = Object.keys(CATEGORIES);
  const kind = (e: Entry) => CATALOG[e.item.type]?.name ?? e.item.name;
  return groups.map((group) => {
    // The size that is really in the layout is a better guess than the usual one.
    const { item, deleted } = group.find((p) => p.placed.length && p.item.name === group[0].item.name) ?? group[0];
    return { item, category: categoryOf(item.type), placed: group.flatMap((p) => p.placed), ...(deleted && { deleted }) };
  }).sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category) || kind(a).localeCompare(kind(b)));
}
