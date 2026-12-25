import type { Footprint, Item, WallPaint } from '../types';
import type { Space } from '../geometry/space';

/** What the page and the server exchange. The page reads the building but never changes it. */
export interface Project {
  home?: string;
  version?: string;
  space: Space;
  /** Read from the layout file. The page never changes these two. */
  walls?: WallPaint;
  unusedDoors?: string[];
  /** Fitted to `space`, whatever rooms the file was last saved in. */
  items: Item[];
  deleted?: Item[];
}

/** What the page sends back. */
export interface Saved {
  home?: string;
  version?: string;
  drawnIn: Footprint;
  items: Item[];
  deleted?: Item[];
}

export interface Home {
  id: string;
  name: string;
}

export const ORIGINAL = 'original';
export interface Version {
  id: string;
  name: string;
}
