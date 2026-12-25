import { readFileSync } from 'node:fs';
import type { Layout } from '../src/types';
import { parseLayout } from '../src/data/format';
import { addObject } from '../src/furniture/custom';

/** The layouts handed over with the PRD. */
export const handoffText = (name: string) =>
  readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8');
export const handoff = (name: string): Layout => parseLayout(JSON.parse(handoffText(name)));

export const find = (l: Pick<Layout, 'items'>, name: string) => {
  const item = l.items.find((i) => i.name === name);
  if (!item) throw new Error(`No piece called ${name}`);
  return item;
};

const NAMES: Record<string, string> = { artForest: 'Forest painting', artYellow: 'Yellow painting' };
/** Adds a painting the way people do, with a file of its own. */
export const addPainting = (type: string, w: number, h: number, hangsAt: number) =>
  addObject(type, { name: NAMES[type] ?? type, category: 'Walls', size: [w, 1.3, h], color: '#312723', hangsAt, picture: `${type}.png` });
