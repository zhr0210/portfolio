import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SCENES,
  isScene,
  sceneAt,
  chapterFor,
  reveal,
  smooth,
} from '../src/features/continuum/timeline.ts';
import { FPS, FRAMES, frameAt, timecode, shotAt } from '../src/features/continuum/edit.ts';
import { fillMap, combine, original, matte, names } from '../src/features/continuum/composite.ts';
import { lens, particle, pointScreen, gardenAspect } from '../src/features/continuum/cloudMath.ts';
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

test('Measured chapters follow document positions in either direction and after reflow', () => {
  const positions = [0, 900, 1880, 3020, 5560, 7370, 8900, 9960, 16650];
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
  const anchors = SCENES.map((name, i) => ({ name, top: positions[i] }));
  for (const height of [568, 844, 900, 1080]) {
    for (const { name, top } of [...anchors, ...anchors.slice().reverse()]) {
      assert.ok(isScene(name));
      assert.equal(sceneAt(anchors, top, height), name);
      assert.equal(chapterFor(name), ['layers', 'world'].includes(name) ? 'ai' : name);
    }
  }
  assert.equal(sceneAt(anchors, 8600, 568), 'layers');
  assert.equal(sceneAt(anchors, 8600, 900), 'world');
  const changed = anchors.map((a) => (a.top > 3000 ? { ...a, top: a.top + 500 } : a));
  assert.equal(sceneAt(changed, 8600, 900), 'layers');
  for (const key of [undefined, null, 'works', '__proto__', '', 4])
    assert.equal(isScene(key), false);
});

test('Section entry, full visibility and sticky travel use independent distances', () => {
  assert.deepEqual(reveal(1200, 1700, 1000), { view: 0, enter: 0, travel: 0 });
  assert.deepEqual(reveal(0, 1000, 1000), { view: 0.5, enter: 1, travel: 0 });
  assert.equal(reveal(500, 1700, 1000).enter, 0.5);
  assert.equal(reveal(-350, 1700, 1000).travel, 0.5);
  assert.equal(reveal(-700, 1700, 1000).travel, 1);
  assert.deepEqual(reveal(-900, 600, 1000), { view: 1, enter: 1, travel: 1 });
  for (const value of [0, 0.2, 0.5, 0.8, 1])
    assert.ok(Math.abs(smooth(0, 1, value) + smooth(0, 1, 1 - value) - 1) < 1e-6);
});

test('The six-second edit cuts on frame 72 and swapping shots keeps the same clock', () => {
  assert.equal(FPS, 24);
  assert.equal(FRAMES, 144);
  assert.equal(frameAt(-1), 0);
  assert.equal(timecode(frameAt(0)), '00:00:00');
  assert.equal(timecode(frameAt(0.5)), '00:03:00');
  assert.equal(timecode(frameAt(1)), '00:05:23');
  for (let i = 0; i < FRAMES; i++) {
    assert.equal(frameAt(i / (FRAMES - 1)), i);
    assert.equal(shotAt(i, false), i < 72 ? 0 : 1);
    assert.equal(shotAt(i, true), i < 72 ? 1 : 0);
  }
});

test('Leaf texture and position shape the blend, keeping both endpoints exact and inputs intact', () => {
  const a = new Uint8ClampedArray([1, 2, 3, 255, 4, 5, 6, 255, 7, 8, 9, 255, 10, 11, 12, 255]);
  const b = new Uint8ClampedArray([
    240, 170, 38, 255, 228, 190, 65, 255, 170, 136, 88, 255, 232, 166, 88, 255,
  ]);
  const dark = fillMap(b, 4, new Uint8ClampedArray(16));
  const light = fillMap(b, 4, new Uint8ClampedArray(16).fill(255));
  assert.ok(dark.every((v, i) => v >= light[i] && light[i] >= 0 && v <= 1));
  assert.ok(dark[0] < dark[2]);
  const source = a.slice(),
    study = b.slice();
  assert.deepEqual(
    combine(a, b, light, { mix: 0, lighting: { tone: 1, weight: 1, preserve: false } }),
    source,
  );
  assert.deepEqual(combine(a, b, dark, original), study);
  let previous = source;
  for (let i = 0; i <= 100; i++) {
    const image = combine(a, b, dark, { ...original, mix: i / 100 });
    assert.ok(image.every((v, j) => v >= previous[j] && v <= b[j]));
    previous = image;
  }
  assert.notDeepEqual(
    combine(a, b, dark, { ...original, mix: 0.4 }),
    combine(a, b, light, { ...original, mix: 0.4 }),
  );
  assert.deepEqual(a, source);
  assert.deepEqual(b, study);
});

test('The five masks partition the frame including its light, canopy and reflected floor', () => {
  const green = [19, 32, 16],
    orange = [235, 130, 34];
  assert.equal(matte(0.01, 0.5, ...green), 0);
  assert.equal(matte(0.51, 0.95, ...orange), 1);
  assert.equal(matte(0.51, 0.54, ...orange), 2);
  assert.equal(matte(0.55, 0.04, ...green), 3);
  assert.equal(matte(0.99, 0.5, ...green), 4);
  const counts = Array(names.length).fill(0);
  for (let i = 0; i < 120; i++)
    for (let j = 0; j < 86; j++) {
      const layer = matte(i / 119, j / 85, ...(i % 2 ? green : orange));
      assert.ok(Number.isInteger(layer) && layer >= 0 && layer < names.length);
      counts[layer]++;
    }
  assert.ok(counts.every((n) => n > 0));
  assert.equal(
    counts.reduce((a, b) => a + b),
    120 * 86,
  );
});

test('Point cloud retains perspective at the source view and moves with the camera', () => {
  const front = lens({ yaw: 0, pitch: 0, walk: 0 }, 2);
  const left = lens({ yaw: -0.4, pitch: 0, walk: 0 }, 2);
  const right = lens({ yaw: 0.4, pitch: 0, walk: 0 }, 2);
  const near = lens({ yaw: 0, pitch: 0, walk: 0.7 }, 2);
  const center = particle(room.x, room.y, 0);
  const show = (view, pt) => pointScreen(view, pt.x, pt.y, pt.z);
  assert.equal(show(front, center).x, 0);
  assert.equal(show(left, center).x, -show(right, center).x);
  assert.ok(show(left, center).x < 0);
  for (const [u, v] of [
    [0, 0.4],
    [0.7, 0.5],
    [0.8, 0.8],
    [1, 0.2],
  ]) {
    const pt = particle(u, v, 0),
      screen = show(front, pt);
    assert.ok(Math.abs((screen.x * screen.d) / pt.z / front.x / gardenAspect + room.x - u) < 1e-7);
    assert.ok(Math.abs(show(near, pt).x) > Math.abs(screen.x));
    for (const ratio of [0.6, 1.4, 3.15]) {
      const p = show(lens({ yaw: 1.1, pitch: -0.1, walk: 0.92 }, ratio), pt);
      assert.ok(Object.values(p).every(Number.isFinite));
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
