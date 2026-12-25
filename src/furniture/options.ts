import type { Item } from '../types';

/** A part of a piece that comes in several colors. More kinds of choices can join `key` as pieces need them. */
export interface PartOption {
  part: string;
  /** The field of the piece that holds the choice. */
  key: 'color';
  choices: [name: string, color: string][];
}

const VELVET: PartOption['choices'] = [
  ['Burgundy', '#6e1f30'], ['Golden brown', '#8f6b2e'], ['Rust', '#9c4a2a'], ['Olive', '#5f6238'],
  ['Forest', '#2f4a3b'], ['Navy', '#2b3a55'], ['Charcoal', '#3d3f42'], ['Oatmeal', '#cdbfa6'],
];

const LINEN: PartOption['choices'] = [
  ['Natural linen', '#d8d0bd'], ['Oat', '#b9a583'], ['Camel', '#a9763f'], ['Terracotta', '#b05c3c'],
  ['Moss', '#6f7350'], ['Sage', '#98a48c'], ['Dusty blue', '#6f8799'], ['Charcoal', '#46484a'], ['Plum', '#5f3542'],
];

/** What can be swapped in the details panel, by type of piece. Pieces that are not listed show no choices. */
const OPTIONS: Record<string, PartOption[]> = {
  librarybench: [{ part: 'Cushion', key: 'color', choices: VELVET }],
  sledchair: [{ part: 'Fabric', key: 'color', choices: LINEN }],
  sledottoman: [{ part: 'Fabric', key: 'color', choices: LINEN }],
};

export const optionsFor = (i: Pick<Item, 'type'>): PartOption[] => OPTIONS[i.type] ?? [];
