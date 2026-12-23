import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SCENES,
  isScene,
  sceneAt,
  chapterFor,
  END,
  STOPS,
  GATE,
  PRINT_END,
  PRINT_STEP,
  sectionWeight,
  approach,
  follow,
  galleryFrame,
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

import {
  SEGMENTS,
  FOCAL,
  geometry,
  shape,
  projectEdge,
  createMesh,
} from '../src/features/continuum/ribbon.ts';
import { exhibition, leaf } from '../src/features/continuum/contactSheet.ts';
import {
  labLayout,
  carriedImage,
  planePose,
  openingAt,
  orbitAt,
} from '../src/features/continuum/optical.ts';
const views = [
  { w: 320, h: 568 },
  { w: 390, h: 844 },
  { w: 844, h: 390 },
  { w: 1024, h: 768 },
  { w: 1440, h: 900 },
  { w: 2560, h: 1080 },
];

test('Camera markers have one interactive scene, even on the reverse trip through all seven works', () => {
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
  for (const key of [undefined, null, 'works', '__proto__', '', 4])
    assert.equal(isScene(key), false);
  for (const key of [...SCENES, ...SCENES.toReversed()]) {
    assert.ok(isScene(key));
    assert.equal(sceneAt(STOPS[key]), key);
    assert.equal(chapterFor(key), ['layers', 'world'].includes(key) ? 'ai' : key);
    assert.equal(sectionWeight(STOPS[key], key), 1);
  }
  for (let j = 0; j < 7; j++) {
    const t = GATE + j * PRINT_STEP;
    assert.equal(sceneAt(t), 'evidence');
    assert.ok(Math.abs(galleryFrame(t, 7) - j) < 1e-6);
  }
  assert.equal(sceneAt(PRINT_END + 0.4), 'evidence');
  assert.equal(sceneAt(END - 0.4), 'footer');
  for (let tick = 0; tick <= END * 100; tick++) {
    const p = tick / 100;
    const visible = SCENES.filter((k) => k !== 'hero' && sectionWeight(p, k) > 0.015);
    assert.ok(visible.length <= 1, 'colliding captions at ' + p);
    for (const name of visible) assert.equal(sceneAt(p), name);
  }
});
test('Inertial travel is bounded, reversible and independent of refresh rate', () => {
  for (const fps of [30, 60, 90, 120]) {
    let v = 0;
    for (let i = 0; i < fps; i++) v = approach(v, 1, 1000 / fps, 200);
    assert.ok(Math.abs(v - (1 - Math.exp(-5))) < 1e-7);
    let p = 0;
    for (const target of [END, 0, 4.355, 4.1, 2.8, 5.33, 0]) {
      for (let t = 0; t < fps * 4 && p !== target; t++) {
        const next = follow(p, target, 1000 / fps, 106);
        assert.ok(Math.abs(target - next) < Math.abs(target - p));
        assert.ok(next >= Math.min(p, target) && next <= Math.max(p, target));
        assert.ok(Math.abs(p - next) < 0.5);
        p = next;
      }
      assert.equal(p, target);
    }
  }
  assert.equal(approach(0, 3, 16, 0), 3);
  for (const v of [0, 0.15, 0.5, 0.9, 1])
    assert.ok(Math.abs(smooth(0, 1, v) + smooth(0, 1, 1 - v) - 1) < 1e-6);
});
test('The seven-frame strip closes into two printable loops without folding through the camera', () => {
  const data = geometry(),
    mesh = createMesh(10);
  assert.equal(mesh.indices.length, SEGMENTS * 10 * 6);
  assert.ok(mesh.indices.every((k) => k < mesh.vertices.length / 8));
  for (const { w, h } of views) {
    for (const style of [0, 0.4, 1]) {
      for (const p of [0.1, 1, 1.65, 2, 2.256, 2.81, 3, 3.31, 3.781, 3.982]) {
        shape(data, {
          p,
          aspect: w / h,
          time: 1.3,
          mx: -0.42,
          my: 0.3,
          position: 0.5,
          turn: 1.34,
          style,
          focus: 0,
          still: false,
        });
        for (let i = 0; i < data.length; i += 5) {
          assert.ok(data[i + 2] < FOCAL);
          assert.ok(projectEdge(data, i, w, h).every(Number.isFinite));
        }
        if (p === 3) {
          for (const k of [0, 1, 2, 5, 6, 7])
            assert.ok(Math.abs(data[k] - data[k + SEGMENTS * 10]) < 1e-5);
          mesh.write(data);
          assert.ok(mesh.vertices.every(Number.isFinite));
          for (let v = 5; v < mesh.vertices.length; v += 8)
            assert.ok(Math.hypot(...mesh.vertices.subarray(v, v + 3)) > 1e-10);
        }
      }
    }
  }
});
test('A dragged output returns to the optical centre, separates along five planes and reunites', () => {
  for (const v of views) {
    const offset = { x: 0.04, y: -0.019 };
    const { gate, input, screen, small } = labLayout(v);
    for (const box of [gate, ...input, screen]) {
      assert.ok(box.x - box.width * 0.5 > 0 && box.x + box.width * 0.5 < v.w);
      assert.ok(box.y - box.height * 0.5 > 0 && box.y + box.height * 0.5 < v.h);
    }
    const result = carriedImage(v, 4, offset);
    assert.equal(result.x, screen.x + offset.x * v.w);
    assert.equal(result.y, screen.y + offset.y * v.h);
    assert.equal(carriedImage(v, 5, offset).x, v.w * 0.5);
    for (let i = 0; i < 5; i++) {
      const start = planePose(v, i, openingAt(4)),
        end = planePose(v, i, openingAt(5.6));
      assert.deepEqual(start, end);
      assert.equal(start.scale, 1);
      const middle = planePose(v, i, openingAt(5));
      assert.ok(middle.scale < 1);
      if (i > 0) assert.ok(middle[small ? 'y' : 'x'] > planePose(v, i - 1, 1)[small ? 'y' : 'x']);
    }
  }
});
test('The first point frame is registered to the output texture, independently of the camera angle', () => {
  for (const [u, v] of [
    [0, 1],
    [0.247, 0.384],
    [0.5, 0.66],
    [0.7, 0.28],
    [1, 0],
  ]) {
    const p = particle(u, v, 0.032);
    const eye = lens({ ...orbitAt(5.48), pitch: 0.03, yaw: 0.52 }, gardenAspect);
    const sample = pointScreen(eye, p.x, p.y, p.z);
    assert.ok(Math.abs(sample.x - (u * 2 - 1)) < 1e-6);
    assert.ok(Math.abs(sample.y - (1 - v * 2)) < 1e-6);
  }
  assert.equal(orbitAt(6).depth, 1);
  assert.equal(orbitAt(GATE).exit, 1);
});
test('A focused print stays in colour, and each of the 28 prints reaches the closing aperture', () => {
  for (const size of views) {
    const pose = (p) => exhibition({ ...size, p, time: 2, x: 0, y: 0, still: false }, 7);
    for (let i = 0; i < 7; i++) {
      const v = pose(GATE + i * PRINT_STEP);
      const main = leaf(v, i, 0);
      assert.ok(Math.abs(main.x - size.w / 2) < 1e-6);
      assert.ok(main.gray < 1e-6);
      assert.equal(main.opacity, 1);
      for (let j = 1; j < 4; j++) assert.equal(leaf(v, i, j).gray, 1);
    }
    const iris = pose(END),
      places = new Set();
    for (let i = 0; i < 28; i++) {
      const at = (p) => leaf(p, Math.floor(i / 4), i % 4);
      const part = at(iris);
      assert.ok(part.opacity > 0.65);
      assert.equal(part.gray, 1);
      assert.ok(Math.hypot(part.x - size.w * 0.5, part.y - iris.mid) > 0.4 * iris.radius);
      places.add([part.x, part.y].join(','));
      for (let j = 0; j < 80; j++)
        assert.ok(Object.values(at(pose(6 + j * 0.06))).every(Number.isFinite));
    }
    assert.equal(places.size, 28);
  }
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
