import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Box3 } from 'three';
import { newItem } from '../src/furniture/catalog';
import { buildModel } from '../src/furniture/models';
import { clear } from '../src/scene/primitives';

for (const type of ['mirror', 'sofa', 'bed', 'tv', 'safari', 'woodbench', 'shoebench', 'archmirror', 'counterstool', 'olive', 'lounge', 'pouf',
  'recordconsole', 'turntable', 'recordledge', 'walltv', 'cornershelf', 'catcabinet',
  'boxbed', 'desklibrary', 'librarycase', 'lantern', 'paperlamp', 'marble-lamp', 'winerack', 'pebble', 'drape', 'banquette', 'railchair', 'amp', 'slatscreen', 'gallery', 'walllibrary', 'halflibrary', 'readingnook', 'wallpanel',
  'hoya', 'fern', 'calathea', 'peperomia', 'palm', 'librarybench', 'sledchair', 'sledottoman', 'moneytree', 'pedestal']) {
  test(`${type} geometry respects its floor footprint after resizing`, () => {
    const item = newItem(type, 0, 0);
    for (const scale of [1, 1.25]) {
      const w = item.w * scale, d = item.d / scale;
      const model = buildModel({ ...item, w, d });
      const { min, max } = new Box3().setFromObject(model, true);
      clear(model);
      assert.ok(Math.abs(min.y) < 0.01);
      assert.ok(min.x >= -w / 2 - 0.01 && max.x <= w / 2 + 0.01);
      // Its plants trail a little way out over the front.
      const spill = type === 'walllibrary' || type === 'halflibrary' ? 2.2 : 0.01;
      assert.ok(min.z >= -d / 2 - 0.01 && max.z <= d / 2 + spill);
      assert.ok(max.x - min.x > w * 0.95 && max.z - min.z > d * 0.95);
      // The TV's stored height measures the console surface.
      if (type === 'tv') assert.ok(max.y > item.h);
      else assert.ok(Math.abs(max.y - item.h) < 0.5);
    }
  });
}
