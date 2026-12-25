import { parseSpace, type Space } from '../src/geometry/space';

// A one-bedroom apartment, at any size. The tests use it as their home.

export interface Sizes {
  kit: number; ent: number; livW: number; livL: number; bedW: number; bedL: number; nook: number; breast: number; breastD: number; ceil: number;
}

/** The sizes of the two sketches in data/. */
export const SKETCH: Sizes = { kit: 187, ent: 151, livW: 101, livL: 200, bedW: 149, bedL: 175, nook: 53, breast: 68, breastD: 13, ceil: 102 };
/** The same apartment, measured again and a little narrower. */
export const MEASURED: Sizes = { kit: 187, ent: 148, livW: 95, livL: 200, bedW: 140, bedL: 175, nook: 53, breast: 68, breastD: 16, ceil: 96 };

export function apartmentFile(s: Sizes, divider: 'wall' | 'bookcase' = 'wall') {
  const shelves = divider === 'bookcase';
  const step = -1.5;
  const front = s.kit - 24;
  const range = front - 42 - 7;
  const barn = s.kit + s.livL;
  const bed = barn + 4;
  const end = bed + s.bedL;
  const bedW = Math.max(s.bedW, s.livW + 44);
  const passage = s.livW - 33;
  const closet = passage - 2;
  const closetFront = bed + 30;
  const hingeY = s.ent - 5;
  const second = s.livW + 41;
  const bumpEnd = end - s.nook;
  const window = (from: number, to: number, sill: number, top: number, rail: number, more = {}) => ({ kind: 'window', from, to, sill, top, rail, ...more });
  const passageway = { kind: 'open', from: passage, to: s.livW, top: 82 };
  const secondDoor = { kind: 'door', id: 'bedroom2', name: 'second bedroom door', from: second - 31, to: second, hinge: 'to', swings: 'east', style: 'panel' };
  const low = { level: step, baseboard: false, light: 'front', exposure: [1.35, 2.3], downlights: [] as number[][] };
  const pairs = (width: number, ...at: number[]) => at.flatMap((x) => [[x, width * 0.26], [x, width * 0.74]]);
  const lights: number[] = [];
  for (let x = s.kit + 32; x < barn - 12; x += 62) lights.push(x);
  return {
    format: 1,
    units: 'inches',
    name: 'Test apartment',
    ceiling: s.ceil,
    sun: [1, 0.34],
    rooms: [
      { id: 'bed', name: 'Bedroom', areas: [[bed, 0, end, bedW]], exposure: [1, 1.4], downlights: pairs(bedW, bed + 42, end - 40) },
      { id: 'living', name: 'Living room', areas: [[front, 0, barn, s.livW]], main: true, exposure: [1.25, 1.5], downlights: pairs(s.livW, ...lights) },
      { id: 'entry', name: 'Entry', areas: [[86, 66, front, s.ent]], ...low },
      { id: 'bath', name: 'Bathroom', areas: [[0, 70, 82, s.ent]], floor: 'tile', ...low },
      { id: 'kitchen', name: 'Kitchen', areas: [[0, 0, front, 66]], ...low },
    ],
    walls: [
      { id: 'north', rect: [-5, -5, end + 5, 0] },
      { id: 'rangeWall', rect: [range - 66, 0, range, 10] },
      { id: 'west', rect: [-5, 0, 0, s.ent], openings: [window(18, 46, 27, 91, 55, { light: 23 / 18 })] },
      { id: 'entrySouth', rect: [-5, s.ent, front + 5, s.ent + 5] },
      {
        id: 'front', rect: [front, s.livW, front + 5, s.ent],
        openings: [{ kind: 'door', id: 'front', name: 'front door', from: hingeY - 34, to: hingeY, hinge: 'to', swings: 'west', entrance: true }],
      },
      { id: 'livingSouth', rect: [front + 5, s.livW, barn, s.livW + 5] },
      ...(shelves ? [
        { id: 'partition', rect: [barn, s.livW + 3, bed, bedW], openings: [secondDoor], whole: true },
        { id: 'bookcase', rect: [barn, 0, barn + 12, s.livW + 3], openings: [passageway], whole: true, shelving: true },
      ] : [
        { id: 'partition', rect: [barn, 0, bed, bedW], openings: [passageway, secondDoor], whole: true },
        { id: 'closetSide', rect: [bed, closet - 3, closetFront, closet], whole: true },
        {
          id: 'closet', rect: [closetFront - 3, 0, closetFront, closet - 3], whole: true,
          openings: [{ kind: 'door', id: 'closet', name: 'closet door', from: 3, to: closet - 5, top: 95, swings: 'east', double: true }],
        },
      ]),
      { id: 'bedSouth', rect: [barn, bedW, end + 5, bedW + 5] },
      { id: 'east', rect: [end, 0, end + 5, bedW], openings: [window(16, 46, 23, 92, 61.5), window(bedW - 46, bedW - 16, 23, 92, 61.5)] },
      { id: 'bathWall', rect: [0, 66, 86, 70], openings: [{ kind: 'door', id: 'bathroom', name: 'bathroom door', from: 8, to: 36, swings: 'south' }] },
      { id: 'bathEast', rect: [82, 70, 86, s.ent] },
    ],
    fixtures: [
      { id: 'sink', kind: 'counter', name: 'sink counter', rect: [0, 0, range - 66, 25], sink: 0.6 },
      { id: 'prep', kind: 'counter', name: 'stove counter', rect: [range - 66, 10, range - 30, 35], drawers: true },
      { id: 'stove', kind: 'stove', rect: [range - 30, 10, range, 37] },
      { id: 'microwave', kind: 'microwave', rect: [range - 30, 10, range, 26] },
      { id: 'uppers1', kind: 'uppers', rect: [0, 0, range - 66, 12] },
      { id: 'uppers2', kind: 'uppers', rect: [range - 66, 10, range - 30, 22] },
      { id: 'uppers3', kind: 'uppers', rect: [range - 30, 10, range, 22], bottom: 70 },
      { id: 'fridge', kind: 'fridge', rect: [front - 42, 0, front - 12, 30] },
      { id: 'bar', kind: 'bar', rect: [front, 0, s.kit, 46], facing: 'east', height: 34.5, overhang: { front: 8, back: 1, start: 0, end: 1 } },
      { id: 'stove-pipe', kind: 'pipe', name: 'stove pipe', rect: [range + 1, 8, range + 4, 11] },
      { id: 'window-pipe', kind: 'pipe', name: 'window pipe', rect: [1, 50, 3, 52], facing: 'east' },
      { id: 'bedroom-pipe', kind: 'pipe', name: 'bedroom pipe', rect: [end - 4, 2, end - 2, 4], facing: 'west', color: '#ffffff' },
      { id: 'bump', kind: 'column', name: 'wall bump', rect: [bumpEnd - s.breast, 0, bumpEnd, s.breastD] },
      { id: 'radiator', kind: 'radiator', rect: [end - 10, 16, end, 45], facing: 'west' },
      ...(shelves ? [] : [
        { id: 'closet', kind: 'blocked', name: 'closet', rect: [bed, 0, closetFront, closet] },
        { id: 'barn-door', kind: 'barn-door', name: 'parked barn door', rect: [barn - 4, passage - 40, barn, passage], facing: 'west' },
      ]),
      { id: 'shower', kind: 'shower', rect: [48, s.ent - 56.5, 82, s.ent - 1.5], facing: 'west' },
      { id: 'toilet', kind: 'toilet', rect: [28.5, s.ent - 27, 45.5, s.ent - 1], facing: 'north' },
      { id: 'basin', kind: 'basin', rect: [9, s.ent - 17.5, 29, s.ent - 0.5], facing: 'north' },
    ],
  };
}

export const apartment = (sizes: Sizes, divider?: 'wall' | 'bookcase'): Space => parseSpace(apartmentFile(sizes, divider));

/** Where the main walls stand, so that tests need no bare numbers. */
export const landmarks = (s: Sizes) => {
  const barnWall = s.kit + s.livL;
  const bedEnd = barnWall + 4 + s.bedL;
  const bumpEnd = bedEnd - s.nook;
  return { livW: s.livW, frontWall: s.kit - 24, barnWall, bedStart: barnWall + 4, bedEnd, bedW: Math.max(s.bedW, s.livW + 44), bumpEnd, bumpStart: bumpEnd - s.breast };
};
