import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CLOCK,
  SCENES,
  sceneAt,
  chapterAt,
  sceneFrame,
  pageStyle,
} from '../src/features/continuum/timeline.ts';
import {
  boundedPosition,
  distanceAt,
  pointAt,
  project,
  relight,
  room,
  sourceAt,
} from '../src/features/continuum/room.ts';
import { aperture, settleTarget } from '../src/features/reel/transition.ts';

test('Each anchor opens a stable frame, including the three experiments under AI', () => {
  assert.deepEqual(SCENES, [
    'hero',
    'profile',
    'method',
    'archive',
    'ai',
    'layers',
    'world',
    'evidence',
    'footer',
  ]);
  for (const id of SCENES) {
    assert.equal(sceneAt(CLOCK[id]), id);
    assert.equal(sceneFrame(id, CLOCK[id]).opacity, 1);
    assert.equal(sceneFrame(id, CLOCK[id]).shift, 0);
    assert.equal(chapterAt(CLOCK[id]), ['layers', 'world'].includes(id) ? 'ai' : id);
  }
});
test('Forward and reverse scrubbing keep one accessible section and no blank frames', () => {
  for (const reduced of [false, true])
    for (let i = 1000; i >= 0; i--) {
      const p = i / 1000,
        frames = SCENES.map((id) => sceneFrame(id, p, reduced));
      assert.equal(frames.filter((f) => f.current).length, 1);
      assert.ok(Math.abs(frames.reduce((sum, f) => sum + f.opacity, 0) - 1) < 1e-7);
      assert.ok(frames.every((f) => f.local >= 0 && f.local <= 1));
      if (reduced) assert.ok(frames.every((f) => f.shift === 0 && f.opacity === Number(f.current)));
    }
});
test('Adjacent sheets meet at one visible edge throughout every page turn', () => {
  function visibleBounds(shift) {
    const { transform, clipPath } = pageStyle(shift);
    if (transform === 'none') return [0, 100];
    const y = parseFloat(transform.split(',')[1]);
    const [, top, bottom] = clipPath.match(/^inset\(([^%]+)% 0 ([^%]+)% 0\)$/);
    return [y + Number(top), y + 100 - Number(bottom)];
  }
  for (let i = 1; i < SCENES.length; i++) {
    const previous = SCENES[i - 1];
    const next = SCENES[i];
    const seam = (CLOCK[previous] + CLOCK[next]) / 2;
    for (let step = -34; step <= 34; step++) {
      const p = seam + step / 1000;
      const [, end] = visibleBounds(sceneFrame(previous, p).shift);
      const [start] = visibleBounds(sceneFrame(next, p).shift);
      assert.ok(Math.abs(end - start) < 1e-7, previous + ' → ' + next);
    }
  }
});
test('The film aperture starts over the live gallery and expands without reversing', () => {
  assert.deepEqual(aperture(-0.5), aperture(0));
  assert.deepEqual(aperture(1.01), { alpha: 1, field: 0, scale: 0.86, top: 0, side: 0, zoom: 1 });
  let before = aperture(0);
  for (let i = 1; i <= 100; i++) {
    const next = aperture(i / 100);
    assert.ok(next.alpha >= before.alpha && next.field <= before.field);
    assert.ok(next.side <= before.side && next.top <= before.top && next.zoom <= before.zoom);
    before = next;
    const still = aperture(i / 100, true);
    assert.equal(still.scale, 1);
    assert.equal(still.zoom, 1);
    assert.equal(still.alpha + still.field, 1);
  }
});
test('Small trackpad movements are ignored and an intentional reverse exits the film', () => {
  assert.equal(settleTarget(0.03, 1), 0);
  assert.equal(settleTarget(0.25, 1), 1);
  assert.equal(settleTarget(0.76, -1), 0);
  assert.equal(settleTarget(0.99, -1), 1);
});
test('The four projected walls and far plane reconstruct the source photograph', () => {
  assert.equal(distanceAt(0.505, 0.65), room.far);
  for (let i = 0; i <= 24; i++)
    for (let j = 0; j <= 24; j++) {
      const u = i / 24,
        v = j / 24,
        point = pointAt(u, v);
      assert.ok(point.z >= 1 && point.z <= room.far);
      if (i === 0 || i === 24 || j === 0 || j === 24) assert.equal(point.z, 1);
      for (const camera of [
        { pan: 0, move: 0 },
        { pan: 0.29, move: 0.38 },
        { pan: -0.18, move: 0.91 },
      ]) {
        const screen = project(point, camera);
        const sample = sourceAt(screen.x, screen.y, camera);
        assert.ok(
          Math.abs(sample.x - u) < 1e-8 &&
            Math.abs(sample.y - v) < 1e-8 &&
            Math.abs(sample.z - point.z) < 1e-8,
        );
      }
    }
});
test('A moved camera reveals unknown space and gives the near plane more parallax', () => {
  const camera = { pan: 0.38, move: 0 };
  assert.ok(sourceAt(1, 0.55, camera).z < 1);
  assert.ok(Math.abs(project(pointAt(0, 0.4), camera).x) > 0.2);
  assert.ok(Math.abs(project(pointAt(room.x, room.y), camera).x - room.x) < 1e-8);
});
test('Node bounds keep handles reachable, and relighting preserves source pixels at zero strength', () => {
  const position = boundedPosition({ x: -2, y: 3 }, { x: 0.2, y: 0.4 });
  assert.ok(position.x >= 0.1 && position.y <= 0.8);
  const before = new Uint8ClampedArray([181, 142, 105, 255, 255, 255, 255, 235]);
  const after = new Uint8ClampedArray(8);
  relight(before, after, { weight: 0, preserve: false, tone: 2 });
  assert.deepEqual(before, after);
  relight(before, after, { weight: 1, preserve: true, tone: 1 });
  assert.ok(after[0] < after[2]);
  assert.deepEqual(after.slice(4), before.slice(4));
  relight(before, after, { weight: 1, preserve: false, tone: 0 });
  assert.ok(after[0] > after[2]);
  assert.equal(after[7], 235);
});
