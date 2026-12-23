import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAPTERS,
  END,
  SCENES,
  STOPS,
  WORKS,
  WORKS_AT,
  WORKS_END,
  WORK_READ,
  WORK_STEP,
  cutAt,
  follow,
  passage,
  presence,
  reading,
  sceneAt,
  sceneFor,
  weight,
  workStop,
} from '../src/features/movable/score.ts';
import {
  cleanWord,
  cover,
  gridFor,
  layoutWord,
  reorder,
  towerCell,
} from '../src/features/movable/grid.ts';
import { frameWindow, seekFrom, splitTitle } from '../src/features/reader/map.ts';
import { rise, settleTarget, strips } from '../src/features/reel/transition.ts';
import { shutter } from '../src/lib/wipe.ts';

test('Every chapter stop shows its own copy at full strength and nothing else', () => {
  for (const id of SCENES) {
    assert.equal(sceneAt(STOPS[id]), id);
    if (id === 'hero') continue;
    for (const other of SCENES.filter((s) => s !== 'hero')) {
      const k = weight(presence(STOPS[id], other));
      assert.equal(Math.round(k * 1000) / 1000, other === id ? 1 : 0, `${other} at ${id}`);
    }
  }
  for (const [id] of CHAPTERS) assert.ok(id in STOPS);
  assert.ok(SCENES.every((id, i) => !i || STOPS[id] > STOPS[SCENES[i - 1]]));
});
test('Old addresses still resolve and unknown ones do not', () => {
  assert.equal(sceneFor('layers'), 'sorted');
  assert.equal(sceneFor('world'), 'sorted');
  for (const id of ['', 'works', 'constructor', null, 3]) assert.equal(sceneFor(id), null);
});
test('Each pose is fully settled at its stop and transitions run both ways without gaps', () => {
  for (let i = 1; i <= WORKS_AT; i++) {
    const before = passage(i - 1e-6),
      after = passage(i);
    assert.equal(before.t, 1);
    assert.equal(before.to, after.from);
    assert.equal(after.t, 0);
  }
  assert.deepEqual(passage(WORKS_END), { from: 6, to: 7, t: 0 });
  assert.equal(passage(END).t, 1);
  assert.equal(passage(0).t, 0);
});
test('Every longform is read end to end before the wall turns to the next one', () => {
  for (let i = 0; i < WORKS; i++) {
    const at = workStop(i);
    assert.equal(reading(at + 1e-9).index, i);
    assert.ok(reading(at + 1e-9).read < 1e-6);
    const last = i === WORKS - 1;
    const done = reading(at + WORK_STEP * (last ? 1 : WORK_READ) - 1e-9);
    assert.ok(done.read > 0.999999);
    assert.equal(done.focus, i);
  }
  let focus = -1;
  for (let p = WORKS_AT; p <= WORKS_END; p += 0.01) {
    const now = reading(p).focus;
    assert.ok(now >= focus);
    focus = now;
  }
  assert.equal(focus, WORKS - 1);
});
test('Following is frame-rate independent, bounded and reaches its goal', () => {
  const run = (dt) => {
    let v = 0;
    for (let t = 0; t < 400; t += dt) v = follow(v, 0.2, dt, 120);
    return v;
  };
  assert.ok(Math.abs(run(8) - run(16)) < 0.004);
  assert.ok(follow(0, 13, 16, 120) < 0.4);
  let v = 0,
    n = 0;
  while (v !== 5 && n++ < 2000) v = follow(v, 5, 16, 120);
  assert.equal(v, 5);
  assert.ok(cutAt(1.4) < -1 && cutAt(2.6) > 1);
});

for (const [w, h] of [
  [1440, 900],
  [2560, 1080],
  [844, 390],
  [820, 1180],
  [390, 844],
])
  test(`The wall divides evenly into seven longforms of four slices: ${w}×${h}`, () => {
    const grid = gridFor(w, h);
    assert.equal(grid.cols % WORKS, 0);
    assert.equal(grid.rows % 4, 0);
    assert.equal(grid.count, grid.cols * grid.rows);
    const seen = new Set();
    for (let row = 0; row < grid.rows; row++)
      for (let col = 0; col < grid.cols; col++) {
        const c = towerCell(col, row, grid);
        assert.ok(c.work >= 0 && c.work < WORKS && c.segment >= 0 && c.segment < 4);
        seen.add([c.work, c.column, c.segment, c.line].join());
      }
    assert.equal(seen.size, grid.count);
  });
test('Reordering moves every block exactly once and keeps the light-to-dark ranking', () => {
  const n = 5000,
    a = Float32Array.from({ length: n }, (_, i) => ((i * 7919) % n) / n),
    b = Float32Array.from({ length: n }, (_, i) => i / n);
  const target = reorder(a, b);
  assert.deepEqual(
    [...target].sort((x, y) => x - y),
    Array.from({ length: n }, (_, i) => i),
  );
  let far = 0;
  for (let i = 0; i < n; i++) far = Math.max(far, Math.abs(a[i] - b[target[i]]));
  assert.ok(far < 0.04, `rank drift ${far}`);
  assert.deepEqual(reorder(a, b), target);
  assert.throws(() => reorder(a, b.slice(1)));
});
test('Pictures cover the wall without leaving the image', () => {
  for (const image of [0.6, 1, 1.75])
    for (const wall of [0.46, 1.6, 2.4]) {
      const [sx, sy, ox, oy] = cover(image, wall, 0.5, 0.8);
      assert.ok(ox >= 0 && oy >= 0 && ox + sx <= 1.000001 && oy + sy <= 1.000001);
      assert.ok(Math.abs((image * sx) / sy - wall) < 1e-9);
    }
});
test('Typed words are cleaned, limited and wrapped to the largest size', () => {
  assert.equal(cleanWord('  a\u0000b\n c '), 'a b c ');
  assert.equal(Array.from(cleanWord('一二三四五六七八九十')).length, 8);
  assert.deepEqual(layoutWord('活字', 100, 50).lines, ['活字']);
  assert.deepEqual(layoutWord('活字', 50, 120).lines, ['活', '字']);
  assert.equal(layoutWord('BERLIN', 60, 90).lines.join(''), 'BERLIN');
});
test('The reader map mirrors the viewport and seeks inside the artwork', () => {
  const top = 100,
    height = 5000,
    view = 900;
  assert.equal(frameWindow(100, view, top, height).top, 0);
  assert.equal(frameWindow(top + height - view, view, top, height).end, 0);
  assert.equal(frameWindow(top + height, view, top, height).end, 1);
  assert.equal(seekFrom(0, view, top, height), top);
  assert.equal(seekFrom(1, view, top, height), top + height - view);
  const at = seekFrom(0.5, view, top, height);
  assert.ok(Math.abs(frameWindow(at, view, top, height).progress - 0.5) < 1e-9);
  assert.deepEqual(splitTitle('启幕盛典'), ['启幕', '盛典']);
  assert.equal(splitTitle('全运会接待回顾').join(''), '全运会接待回顾');
});
test('Seven strips rise monotonically and the film settles to the scrolled side', () => {
  let last = strips(0);
  assert.ok(last.every((v) => v === 1));
  for (let p = 0.02; p <= 1; p += 0.02) {
    const next = strips(p);
    assert.ok(next.every((v, i) => v <= last[i] + 1e-9));
    last = next;
  }
  assert.ok(strips(1).every((v) => v === 0));
  assert.equal(rise(0).alpha, 0);
  assert.equal(rise(1).clip, 'none');
  assert.equal(rise(0.5, true).clip, 'none');
  assert.equal(settleTarget(0.03, 1), 0);
  assert.equal(settleTarget(0.97, -1), 1);
  assert.equal(settleTarget(0.5, 1), 1);
  assert.equal(settleTarget(0.5, -1), 0);
});
test('The page wipe is open at both ends and shut in the middle', () => {
  for (const delay of [0, 0.4, 1]) {
    assert.equal(shutter(0, delay), 0);
    assert.equal(shutter(0.5, delay), 1);
    assert.equal(shutter(1, delay), 0);
  }
});
