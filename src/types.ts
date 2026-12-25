/** One piece of furniture. x and y are its center; rot is degrees clockwise seen from above. */
export interface Item {
  type: string;
  name: string;
  x: number;
  y: number;
  rot: number;
  w: number;
  d: number;
  h: number;
  /** Height of its underside off the floor, for pieces hung on a wall. Left out when it stands. */
  z?: number;
  color: string;
}

/** Wall colors by room id. Rooms left out keep the color in the space file. */
export type WallPaint = Record<string, string>;

export interface Layout {
  name: string;
  /** Another version of the building to use, from `space.<name>.json`. Left out for the building as it is. */
  space?: string;
  walls?: WallPaint;
  /** Doors kept shut for good, so furniture can stand in front of them. */
  unusedDoors?: string[];
  /**
   * The rooms the positions were drawn in. The space file always decides how big the rooms are; when the
   * two differ, loading the layout moves its furniture to match.
   */
  drawnIn: Footprint;
  items: Item[];
  deleted?: Item[];
}

/** Where the rooms and columns are, which is all it takes to move furniture along when they change. */
export interface Footprint {
  rooms: Record<string, Rect[]>;
  columns: Record<string, { rect: Rect; facing: Side }>;
}

/** A side of the plan. North is y = 0. It is a drawing convention, not a compass direction. */
export type Side = 'north' | 'east' | 'south' | 'west';

/** x0, y0, x1, y1 */
export type Rect = [number, number, number, number];
export type Point = [number, number];
