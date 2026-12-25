import type { Footprint, Item, WallPaint } from '../types';
import { carry } from '../geometry/carry';
import { footprintOf, type Space } from '../geometry/space';
import { plan, type Plan } from '../geometry/plan';
import type { HomeApi } from './api';
import { clearance } from '../fit/clearance';
import { hangs, roleOf } from '../furniture/catalog';
import { restingOn } from '../geometry/shapes';
import { formatItems, MAX_ITEMS, MAX_LIFT, MAX_SIZE, MIN_SIZE } from './format';
import { ORIGINAL, type Project, type Saved } from './protocol';

/** What changed, so listeners redo only the work they need to. 'moved' is the selected pieces only. */
export type Change = 'space' | 'items' | 'moved' | 'selection' | 'status';

export type Dimension = 'w' | 'd' | 'h';

const UNDO_LIMIT = 80;
/** A side this close to a wall or another piece stays put when the width changes. */
const TOUCHING = 1;
const RETRY_MS = 3000;
const copy = (items: Item[]) => items.map((i) => ({ ...i }));

/** The furniture and every change that can be made to it. Changes save themselves. */
export class Planner {
  version: string;
  space: Space;
  walls: WallPaint;
  unusedDoors: string[];
  plan: Plan;
  items: Item[];
  deleted: Item[];
  selection: readonly number[] = [];

  get selected() {
    return this.selection.at(-1) ?? -1;
  }

  /** Why the files cannot be read or written just now, or empty. */
  problem = '';

  private undoStack: Saved[] = [];
  private redoStack: Saved[] = [];
  private listeners: ((change: Change) => void)[] = [];
  private changed = false;
  private saving = false;
  private pendingSave: Promise<void> = Promise.resolve();
  private revision = 0;
  private dragging = false;
  /** The furniture as it was when a drag on a number began. */
  private before?: Item[];
  /** The files changed on disk while there was something to save first. */
  private missedSync = false;

  constructor(project: Project, private readonly api: Pick<HomeApi, 'load' | 'save'>) {
    this.version = project.version ?? ORIGINAL;
    this.space = project.space;
    this.walls = project.walls ?? {};
    this.unusedDoors = project.unusedDoors ?? [];
    this.plan = plan(this.space, this.walls, this.unusedDoors);
    this.items = copy(project.items);
    this.deleted = copy(project.deleted ?? []);
  }

  on(listener: (change: Change) => void) {
    this.listeners.push(listener);
  }

  get current(): Item | undefined {
    return this.items[this.selected];
  }

  get canUndo() {
    return this.undoStack.length > 0;
  }

  get canRedo() {
    return this.redoStack.length > 0;
  }

  get full() {
    return this.items.length >= MAX_ITEMS;
  }

  /** True until every change has reached the files. */
  get unsaved() {
    return this.changed || this.saving;
  }

  // ---- Editing ----

  private get footprint(): Footprint {
    return footprintOf(this.space);
  }

  private snapshot(): Saved {
    return { drawnIn: this.footprint, items: copy(this.items), deleted: copy(this.deleted) };
  }

  /** Call before a change that should be undoable. */
  checkpoint(items = this.items) {
    this.undoStack.push({ ...this.snapshot(), items: copy(items) });
    if (this.undoStack.length > UNDO_LIMIT) this.undoStack.shift();
    this.redoStack = [];
  }

  select(index: number, toggle = false) {
    if (!this.items[index]) {
      if (!this.selection.length) return;
      this.selection = [];
    } else if (toggle) {
      this.selection = this.selection.includes(index)
        ? this.selection.filter(k => k !== index)
        : [...this.selection, index];
    } else {
      if (this.selection.length === 1 && this.selected === index) return;
      this.selection = [index];
    }
    this.emit('selection');
  }

  /** Continuous edits take one checkpoint at the start. endDrag saves the result. */
  private transform(update: (item: Item) => Item, partOfDrag: boolean) {
    if (!this.current) return;
    if (!partOfDrag) this.checkpoint();
    this.dragging = partOfDrag;
    for (const k of this.selection) this.items[k] = update(this.items[k]);
    this.emit(partOfDrag ? 'moved' : 'items');
    if (!partOfDrag) void this.save();
  }

  /** Translate the selection using the grabbed piece as the position reference. */
  edit(change: Partial<Item>, partOfDrag = false, reference = this.selected) {
    const anchor = this.items[reference];
    if (!anchor) return;
    const { x = anchor.x, y = anchor.y, ...rest } = change;
    const dx = x - anchor.x;
    const dy = y - anchor.y;
    this.transform(i => ({ ...i, ...rest, x: i.x + dx, y: i.y + dy }), partOfDrag);
  }

  /** Group elevation is measured at the lowest selected base. */
  get elevation() {
    return this.current ? Math.min(...this.selection.map(k => this.items[k].z ?? 0)) : 0;
  }

  get maxElevation() {
    if (!this.current) return 0;
    const room = this.selection.map(k => {
      const item = this.items[k];
      return Math.min(MAX_LIFT, this.plan.ceil - item.h) - (item.z ?? 0);
    });
    return Math.max(0, Math.round((this.elevation + Math.min(...room)) * 100) / 100);
  }

  setElevation(inches: number, continuous = false) {
    if (!this.current || !Number.isFinite(inches)) return;
    const next = Math.min(this.maxElevation, Math.max(0, Math.round(inches * 100) / 100));
    const delta = next - this.elevation;
    if (!delta) return;
    this.transform(item => {
      const z = Math.round(((item.z ?? 0) + delta) * 100) / 100;
      return { ...item, z: z || undefined };
    }, continuous);
  }

  /** The largest a dimension of the selected piece can be. Height stops at the ceiling. */
  maxSize(axis: Dimension) {
    const item = this.current;
    if (!item) return MAX_SIZE;
    const tallest = Math.max(MIN_SIZE, Math.min(MAX_SIZE, this.plan.ceil - (item.z ?? 0)));
    if (axis === 'h') return roleOf(item) === 'art' ? Math.min(tallest, MAX_SIZE * item.h / item.w) : tallest;
    // A painting gets taller as it gets wider.
    return axis === 'w' && roleOf(item) === 'art' ? Math.min(MAX_SIZE, tallest * item.w / item.h) : MAX_SIZE;
  }

  /**
   * Resizes the one selected piece. Depth grows from its back. Width grows from its middle, or away
   * from whatever one side is touching. Height carries along the pieces standing on top. Paintings
   * keep their proportions.
   */
  resize(axis: Dimension, inches: number) {
    const before = copy(this.items);
    if (!this.applySize(axis, inches)) return;
    this.checkpoint(before);
    this.emit('items');
    void this.save();
  }

  /** Returns whether anything changed. */
  private applySize(axis: Dimension, inches: number) {
    const item = this.current;
    if (!item || this.selection.length !== 1 || !Number.isFinite(inches)) return false;
    const next = Math.min(this.maxSize(axis), Math.max(MIN_SIZE, Math.round(inches * 100) / 100));
    const delta = next - item[axis];
    if (!delta) return false;
    const resized = { ...item, [axis]: next };
    if (roleOf(item) === 'art' && axis !== 'd') {
      const other = axis === 'w' ? 'h' : 'w';
      resized[other] = Math.max(MIN_SIZE, Math.round(item[other] * next / item[axis] * 100) / 100);
    }
    if (axis === 'h') {
      for (const k of restingOn(this.items, this.selected)) {
        const above = this.items[k];
        if (hangs(above)) continue;
        this.items[k] = { ...above, z: Math.max(0, Math.round(((above.z ?? 0) + delta) * 100) / 100) };
      }
    } else {
      const angle = item.rot * Math.PI / 180;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const [along, forward] = axis === 'w' ? [this.freeSide() * delta / 2, 0] : [0, delta / 2];
      resized.x += along * c - forward * s;
      resized.y += along * s + forward * c;
    }
    this.items[this.selected] = resized;
    return true;
  }

  /** True while a number is being dragged. */
  get adjusting() {
    return !!this.before;
  }

  startAdjusting() {
    this.before = this.items;
    this.dragging = true;
  }

  /** Every step starts over from the beginning of the drag, so dragging back restores everything. */
  adjust(what: Dimension | 'z', inches: number) {
    if (!this.before) return;
    this.items = copy(this.before);
    if (what === 'z') {
      this.setElevation(inches, true);
      this.emit('moved');
    } else {
      this.applySize(what, inches);
      this.emit('items');
    }
  }

  /** Saves the result as one undo step, or puts everything back. */
  stopAdjusting(keep: boolean) {
    const { before } = this;
    if (!before) return;
    this.before = undefined;
    this.dragging = false;
    const changed = formatItems(before) !== formatItems(this.items);
    if (keep && changed) this.checkpoint(before);
    else this.items = before;
    this.emit('items');
    if (keep && changed) void this.save();
    else if (this.missedSync) void this.syncFromDisk();
  }

  /** 1 or -1 when only the opposite side of the selected piece touches something, otherwise 0. */
  private freeSide() {
    const { rot } = this.items[this.selected];
    if (rot % 90) return 0;
    const { west, north, east, south } = clearance(this.plan, this.items, this.selected);
    // Each quarter turn moves the piece's right-hand side on to the next wall.
    const sides = [east, south, west, north];
    const turn = ((rot / 90) % 4 + 4) % 4;
    const right = sides[turn] <= TOUCHING;
    const left = sides[(turn + 2) % 4] <= TOUCHING;
    return Number(left) - Number(right);
  }

  endDrag() {
    this.dragging = false;
    void this.save();
  }

  rotate(degrees: number) {
    if (!this.current) return;
    const group = this.selection.map(k => this.items[k]);
    const cx = group.reduce((sum, i) => sum + i.x, 0) / group.length;
    const cy = group.reduce((sum, i) => sum + i.y, 0) / group.length;
    const angle = degrees * Math.PI / 180;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    this.transform(i => ({
      ...i,
      x: cx + (i.x - cx) * c - (i.y - cy) * s,
      y: cy + (i.x - cx) * s + (i.y - cy) * c,
      rot: ((i.rot + degrees) % 360 + 360) % 360,
    }), false);
  }

  removeSelected() {
    if (!this.current) return;
    this.checkpoint();
    const removed = this.items.filter((_, k) => this.selection.includes(k));
    this.deleted = [...removed, ...this.deleted].slice(0, MAX_ITEMS);
    this.replaceItems(this.items.filter((_, k) => !this.selection.includes(k)));
    void this.save();
  }

  /** `cut` is the piece as it was when it was cut or deleted. It is back in the layout now, so it leaves the deleted ones. */
  add(item: Item, cut?: Item) {
    if (this.full) throw new Error(`Layouts can hold up to ${MAX_ITEMS} objects.`);
    this.checkpoint();
    const was = JSON.stringify(cut);
    const index = cut ? this.deleted.findIndex(i => JSON.stringify(i) === was) : -1;
    if (index >= 0) this.deleted.splice(index, 1);
    this.items.push({ ...item });
    this.selection = [this.items.length - 1];
    this.emit('items');
    this.emit('selection');
    void this.save();
  }

  undo() {
    this.step(this.undoStack, this.redoStack);
  }

  redo() {
    this.step(this.redoStack, this.undoStack);
  }

  private step(from: Saved[], to: Saved[]) {
    const s = from.pop();
    if (!s) return;
    to.push(this.snapshot());
    // The rooms may have been resized since. The building belongs to its own file, so refit instead.
    this.deleted = carry(s.deleted ?? [], s.drawnIn, this.footprint);
    this.replaceItems(carry(s.items, s.drawnIn, this.footprint));
    void this.save();
  }

  private replaceItems(items: Item[]) {
    this.items = items;
    this.selection = [];
    this.emit('items');
    this.emit('selection');
  }

  // ---- Files ----

  /** Writes the files. Changes made during a write go out in one more write after it. */
  private save() {
    this.revision++;
    this.changed = true;
    if (this.saving) return;
    this.saving = true;
    this.pendingSave = this.flush();
  }

  private async flush() {
    while (this.changed) {
      this.changed = false;
      try {
        await this.api.save({ version: this.version, ...this.snapshot() });
        this.report('');
      } catch (e) {
        this.changed = true;
        this.report(`Not saved. ${(e as Error).message}`);
        this.saving = false;
        setTimeout(() => {
          if (this.changed && !this.saving) this.save();
        }, RETRY_MS);
        return;
      }
    }
    this.saving = false;
    if (this.missedSync) void this.syncFromDisk();
  }

  async ensureSaved() {
    if (this.dragging) throw new Error('Finish moving furniture first.');
    if (this.unsaved && this.problem) throw new Error(this.problem);
    await this.pendingSave;
    if (this.unsaved || this.dragging) throw new Error(this.problem || 'The layout is still changing.');
  }

  async switchVersion(id: string) {
    if (id === this.version) return;
    await this.ensureSaved();
    const revision = this.revision;
    const disk = await this.api.load(id);
    await this.ensureSaved();
    if (revision !== this.revision) throw new Error('Layout changed. Select the version again.');
    this.revision++;
    this.version = id;
    this.undoStack = [];
    this.redoStack = [];
    if (this.differs(disk)) this.reshape(disk);
    this.deleted = copy(disk.deleted ?? []);
    this.replaceItems(copy(disk.items));
    this.report('');
  }

  /** Takes over files that were changed outside the page, for example by git. Undo goes back. */
  async syncFromDisk() {
    this.missedSync = this.unsaved || this.dragging;
    if (this.missedSync) return;
    const revision = this.revision;
    let disk: Project;
    try {
      disk = await this.api.load(this.version);
    } catch (e) {
      if (revision === this.revision) this.report((e as Error).message);
      return;
    }
    this.missedSync = this.unsaved || this.dragging;
    if (this.missedSync || revision !== this.revision) return;
    this.report('');
    const now = footprintOf(disk.space);
    const refitted = carry(this.items, this.footprint, now);
    const reshaped = this.differs(disk);
    const edited = formatItems(disk.items) !== formatItems(refitted) ||
      formatItems(disk.deleted ?? []) !== formatItems(carry(this.deleted, this.footprint, now));
    if (edited) this.checkpoint();
    if (reshaped) this.reshape(disk);
    if (reshaped || edited) {
      this.deleted = copy(disk.deleted ?? []);
      this.replaceItems(copy(disk.items));
    }
  }

  /** Whether a file describes differently shaped or painted rooms. */
  private differs(disk: Project) {
    const shape = (space: Space, walls: WallPaint = {}, unused: string[] = []) => JSON.stringify([space, walls, unused]);
    return shape(this.space, this.walls, this.unusedDoors) !== shape(disk.space, disk.walls, disk.unusedDoors);
  }

  private reshape(disk: Project) {
    this.space = disk.space;
    this.walls = disk.walls ?? {};
    this.unusedDoors = disk.unusedDoors ?? [];
    this.plan = plan(this.space, this.walls, this.unusedDoors);
    this.emit('space');
  }

  private report(problem: string) {
    if (problem === this.problem) return;
    this.problem = problem;
    this.emit('status');
  }

  private emit(change: Change) {
    for (const l of this.listeners) l(change);
  }
}
