import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Item } from '../types';
import { loadPicture, painting, type Crop } from '../scene/art';
import { box, cylinder, fitted, paint, shade, slab } from '../scene/primitives';
import { Books, dice } from './books';
import { addToCatalog, CATALOG, type Abilities, type CatalogEntry, type Role } from './catalog';
import { cloth, wood } from './finishes';
import { addModel, modelOf } from './models';
import { addToCategory, CATEGORIES } from './objects';
import { pottedPlant } from './potted';
import { addWords } from './words';

// Objects that people added themselves. Each is one file in the objects folder. skills/create-object/kit.md describes the
// fields and the kit for the agents who write them: keep it in step.

/** Any geometry as a part that casts and catches shadows. */
function solid(g: THREE.Object3D, geometry: THREE.BufferGeometry, look: string | THREE.Material) {
  const mesh = new THREE.Mesh(geometry, typeof look === 'string' ? paint(look) : look);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

/** Everything an object's file may use. It cannot import anything itself. */
export const KIT = { THREE, mergeGeometries, solid, box, cylinder, slab, fitted, paint, shade, wood, cloth, Books, dice, pottedPlant };

export interface CustomObject extends Abilities {
  name: string;
  category: string;
  /** Width, depth and height in inches. */
  size: [number, number, number];
  color: string;
  role?: Role;
  /** Underside off the floor, for things that hang. */
  hangsAt?: number;
  words?: string[];
  bulb?: CatalogEntry['bulb'];
  /** Exactly one of these three. */
  build?: (g: THREE.Group, size: Pick<Item, 'w' | 'd' | 'h' | 'color'>, kit: typeof KIT) => void;
  like?: string;
  picture?: string;
  crop?: Crop;
}

const ROLES: Role[] = ['seat', 'top', 'rug', 'art', 'mounted', 'soft'];
const builtIn = new Set(Object.keys(CATALOG));

/** Says what is wrong with an object's file, or returns null. */
export function objectProblem(type: string, value: unknown): string | null {
  const o = (value ?? {}) as Partial<CustomObject>;
  const share = (n: unknown) => typeof n === 'number' && n >= 0 && n <= 1;
  if (!/^[a-z][a-z0-9-]{0,59}$/i.test(type)) return 'its file name must be letters, digits and dashes, starting with a letter';
  if (builtIn.has(type)) return `"${type}" is already the name of a built-in object`;
  if (typeof value !== 'object') return 'it has no default export';
  if (typeof o.name !== 'string' || !o.name.trim() || o.name.length > 60) return 'name must be 1–60 characters';
  if (!Object.hasOwn(CATEGORIES, o.category ?? '')) return `category must be one of ${Object.keys(CATEGORIES).join(', ')}`;
  if (!Array.isArray(o.size) || o.size.length !== 3 || !o.size.every((n) => typeof n === 'number' && n >= 0.4 && n <= 200)) {
    return 'size must be [width, depth, height], each from 0.4 to 200 inches';
  }
  if (typeof o.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(o.color)) return 'color must look like #8b8f93';
  if (o.role !== undefined && !ROLES.includes(o.role)) return `role must be one of ${ROLES.join(', ')}`;
  if (o.hangsAt !== undefined && !(o.hangsAt >= 0 && o.hangsAt <= 144)) return 'hangsAt must be from 0 to 144';
  if (o.words !== undefined && !(Array.isArray(o.words) && o.words.every((w) => typeof w === 'string'))) return 'words must be a list of words';
  if (o.bulb !== undefined && !(share(o.bulb.height) && share(o.bulb.strength))) return 'bulb needs a height and a strength from 0 to 1';
  if ([o.build, o.like, o.picture].filter((x) => x !== undefined).length !== 1) return 'it needs exactly one of build, like and picture';
  if (o.build !== undefined && typeof o.build !== 'function') return 'build must be a function';
  if (o.like !== undefined && !builtIn.has(o.like)) return `like must name a built-in object, not "${o.like}"`;
  if (o.picture !== undefined && !/^[\w-]+\.(png|jpe?g|webp)$/i.test(o.picture)) return 'picture must be the name of a png, jpg or webp file beside it';
  if (o.crop !== undefined && !(Array.isArray(o.crop) && o.crop.length === 4 && o.crop.every(Number.isFinite))) return 'crop must be [x, y, width, height]';
  return null;
}

/** Draws an object with its own code. Throws when that fails. */
export function drawObject(o: CustomObject, g: THREE.Group, w: number, d: number, h: number, color: string) {
  o.build!(g, { w, d, h, color }, KIT);
}

/** Puts an object in the catalog, the Objects panel and the search. Throws when its file is wrong. */
export function addObject(type: string, value: unknown) {
  const problem = objectProblem(type, value);
  if (problem) throw new Error(`The object "${type}" cannot be used: ${problem}.`);
  const o = value as CustomObject;
  const [w, d, h] = o.size;
  const role = o.role ?? (o.picture ? 'art' : undefined);
  addToCatalog(type, {
    name: o.name.trim(), w, d, h, color: o.color.toLowerCase(), role, ...(o.hangsAt !== undefined && { z: o.hangsAt }), ...(o.bulb && { bulb: o.bulb }),
  }, o);
  addToCategory(type, o.category);
  addWords(type, o.words ?? []);
  if (o.picture) addModel(type, painting(type));
  else if (o.like) addModel(type, modelOf(o.like)!);
  else {
    addModel(type, (g, width, depth, height, color) => {
      try {
        drawObject(o, g, width, depth, height, color);
      } catch (e) {
        // One broken object must not take the whole home down.
        console.error(`The object "${type}" could not be drawn.`, e);
        g.clear();
        box(g, width, height, depth, 0, 0, 0, color);
      }
    });
  }
}

/** Loads the objects that people added. Returns what is wrong with those that cannot be used. */
export async function loadObjects(files: string[]): Promise<string[]> {
  const problems = await Promise.all(files.map(async (file) => {
    const type = file.replace(/\.js(\?.*)?$/, '');
    try {
      const module = await import(/* @vite-ignore */ `/objects/${file}`) as { default?: unknown };
      addObject(type, module.default);
      const { picture, crop } = module.default as CustomObject;
      if (picture) await loadPicture(type, `/objects/${picture}`, crop).catch(() => { throw new Error(`The picture ${picture} could not be opened.`); });
      return '';
    } catch (e) {
      return e instanceof SyntaxError || !(e instanceof Error) ? `The object "${type}" cannot be used: ${String(e)}` : e.message;
    }
  }));
  return problems.filter(Boolean);
}
