import assert from 'node:assert/strict';
import { test } from 'node:test';
import { trackpadDetector } from '../src/scene/wheel';

const wheel = (timeStamp: number, deltaY: number, wheelDeltaY: number, deltaX = 0, deltaMode = 0) =>
  ({ timeStamp, deltaX, deltaY, wheelDeltaY, deltaMode });

test('two fingers on a trackpad are told from a mouse wheel', () => {
  assert.equal(trackpadDetector()(wheel(0, 4, -12)), true);
  assert.equal(trackpadDetector()(wheel(0, 0, 0, 7)), true);
  assert.equal(trackpadDetector()(wheel(0, 100, -120)), false);
  assert.equal(trackpadDetector()(wheel(0, 4.000244140625, -120)), false);
  assert.equal(trackpadDetector()(wheel(0, 3, -120, 0, 1)), false);
});

test('a movement keeps the kind it started with until it pauses', () => {
  const fromTrackpad = trackpadDetector();
  // With the page zoomed, a trackpad can pass through a value that looks like a notch.
  assert.equal(fromTrackpad(wheel(0, 2.4, -9)), true);
  assert.equal(fromTrackpad(wheel(16, 32, -120)), true);
  assert.equal(fromTrackpad(wheel(400, 100, -120)), false);
});
