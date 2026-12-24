import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';
import {
  CHAPTERS,
  END,
  SCENES,
  STEPS,
  STOPS,
  WORKS,
  WORKS_AT,
  WORKS_END,
  chapterFor,
  denoiseAt,
  film,
  filmAt,
  follow,
  fromEdge,
  lensAngle,
  playing,
  presence,
  rest,
  sceneAt,
  sceneFor,
  sliceAt,
  splitAt,
  weight,
  workStop,
} from '../src/features/orb/score.ts';
import {
  heroOrb,
  layout,
  orbAt,
  personAt,
  reelAt,
  slicesAt,
  stackAt,
  worldAt,
} from '../src/features/orb/pose.ts';
import { LAYERS, STRIPS } from '../src/features/orb/assets.ts';
import { projects } from '../src/data/projects.js';
import { NOTES, profile } from '../src/data/profile.js';
import { dialRatio, frameWindow, splitTitle } from '../src/features/reader/map.ts';
import { aperture, rise, settleTarget } from '../src/features/reel/transition.ts';
import { eclipse } from '../src/lib/wipe.ts';

const SCREENS = [
  [1440, 810],
  [2560, 1080],
  [1024, 1366],
  [844, 390],
  [390, 844],
];

test('Every chapter stop shows its own copy at full strength and nothing else', () => {
  for (const id of SCENES) {
    assert.equal(sceneAt(STOPS[id]), id);
    if (id === 'hero') continue;
    for (const other of SCENES.filter((s) => s !== 'hero')) {
      const k = weight(presence(STOPS[id], other));
      assert.equal(Math.round(k * 100) / 100, other === id ? 1 : 0, `${other} at ${id}`);
    }
  }
  for (const [id] of CHAPTERS) assert.ok(id in STOPS);
  assert.ok(SCENES.every((id, i) => !i || STOPS[id] > STOPS[SCENES[i - 1]]));
  assert.equal(chapterFor('planet'), 'world');
});
test('With reduced motion the picture always belongs to the chapter being read', () => {
  for (let p = 0; p <= END; p += 0.01) {
    assert.equal(sceneAt(rest(p)), sceneAt(p), `picture at ${p.toFixed(2)}`);
    // 只有明暗降到 0 的分界处才允许换姿态。
    if (Math.abs(rest(p + 0.01) - rest(p)) > 0.05) assert.ok(fromEdge(p) < 0.02);
  }
});
test('The first frame of the light uses the same width rule as the hero page', () => {
  assert.equal(heroOrb(1, layout(1, true).small).x, 0.76);
  assert.equal(heroOrb(820 / 1180, layout(820 / 1180, false).small).x, (0.7 * 820) / 1180);
});
test('Old addresses still resolve and unknown ones do not', () => {
  assert.equal(sceneFor('method'), 'diffuse');
  assert.equal(sceneFor('archive'), 'diffuse');
  assert.equal(sceneFor('ai'), 'diffuse');
  assert.equal(sceneFor('sorted'), 'layers');
  assert.equal(sceneFor('evidence'), 'rolls');
  assert.equal(sceneFor('footer'), 'contact');
  // works 是作品空间的地址，不归首页管。
  for (const id of ['', 'works', 'constructor', null, 3]) assert.equal(sceneFor(id), null);
});

for (const [w, h] of SCREENS)
  test(`The light never jumps or leaves the picture between chapters: ${w}×${h}`, () => {
    const aspect = w / h,
      plan = layout(aspect),
      dot = { x: -0.2 * aspect, y: -0.1, r: 0.05 };
    let last = orbAt(0, aspect, plan, dot);
    const start = heroOrb(aspect, plan.phone);
    assert.deepEqual([last.x, last.y, last.r], [start.x, start.y, start.r]);
    for (let p = 0.005; p <= END; p += 0.005) {
      const now = orbAt(p, aspect, plan, dot);
      const visible = now.power > 0.01 && last.power > 0.01;
      if (visible)
        for (const key of ['x', 'y', 'r'])
          assert.ok(Math.abs(now[key] - last[key]) < 0.09, `${key} jumps at ${p.toFixed(2)}`);
      assert.ok(now.r > 0);
      if (visible) {
        assert.ok(Math.abs(now.x) - now.r < aspect, `off screen at ${p.toFixed(2)}`);
        assert.ok(Math.abs(now.y) - now.r < 1, `off screen at ${p.toFixed(2)}`);
      }
      last = now;
    }
    assert.ok(
      Math.abs(last.x - dot.x) + Math.abs(last.y - dot.y) + Math.abs(last.r - dot.r) < 1e-6,
    );
  });
test('Something always carries the light forward: no empty frame anywhere on the path', () => {
  const plan = layout(16 / 9),
    f = film(
      STRIPS.map((s) => s.ratio),
      plan.reel.width,
      0.7,
    );
  for (let p = 0; p <= END; p += 0.01) {
    const orb = orbAt(p, 16 / 9, plan, { x: 0, y: 0, r: 0.05 }).power > 0.5;
    const cut = slicesAt(p);
    const on =
      orb ||
      (cut.on && cut.fade > 0.5) ||
      stackAt(p, plan).on ||
      (worldAt(p, 16 / 9, plan).on && worldAt(p, 16 / 9, plan).fade > 0.5) ||
      reelAt(p, f).on;
    assert.ok(on, `empty at ${p.toFixed(2)}`);
  }
});
test('Each object hands over to the next at the same place and size', () => {
  for (const [w, h] of SCREENS) {
    const plan = layout(w / h);
    const near = (a, b, what) => assert.ok(Math.abs(a - b) < 0.004, `${what}: ${a} vs ${b}`);
    // 球 → 切片
    near(orbAt(1.9, w / h, plan, { x: 0, y: 0, r: 0.05 }).r, plan.ball, 'ball');
    near(orbAt(1.9, w / h, plan, { x: 0, y: 0, r: 0.05 }).y, plan.disc.y, 'ball height');
    // 最后一片 → 三张图层
    assert.ok(slicesAt(3.7).close > 0.999);
    near(stackAt(3.72, plan).r, plan.disc.final, 'disc');
    near(stackAt(3.72, plan).y, plan.disc.y, 'disc height');
    // 图层合拢 → 全景
    const closed = stackAt(5.05, plan),
      open = worldAt(5.041, w / h, plan);
    near(closed.r, plan.disc.final, 'stack');
    near(open.hole, plan.disc.final, 'hole');
    near(closed.x, open.x, 'centre');
  }
});
test('Denoising covers all thirty-two steps and slicing never closes back into a ball', () => {
  assert.equal(denoiseAt(STOPS.profile), 0);
  assert.equal(denoiseAt(3.4), STEPS);
  let open = 0,
    step = 0;
  for (let p = 1.6; p <= 3.8; p += 0.01) {
    assert.ok(sliceAt(p) >= open - 1e-9 && denoiseAt(p) >= step - 1e-9);
    open = sliceAt(p);
    step = denoiseAt(p);
  }
  assert.equal(splitAt(3.7), 0);
  assert.equal(splitAt(STOPS.layers), 1);
  assert.equal(splitAt(5.05), 0);
});
test('Every longform plays through in the same distance and in order', () => {
  const f = film(
    STRIPS.map((s) => s.ratio),
    0.6,
    0.7,
  );
  assert.equal(STRIPS.length, WORKS);
  assert.equal(projects.length, WORKS);
  STRIPS.forEach((s, i) =>
    assert.ok(Math.abs(s.ratio - projects[i].height / projects[i].width) < 0.001),
  );
  let last = -1;
  for (let p = WORKS_AT; p < WORKS_END; p += 0.05) {
    const now = filmAt(p, f);
    assert.ok(now > last);
    last = now;
  }
  assert.ok(Math.abs(filmAt(WORKS_END, f) - f.total) < 1e-9);
  for (let i = 0; i < WORKS; i++) assert.equal(playing(workStop(i)).index, i);
});
test('Following is frame-rate independent, bounded and reaches its goal', () => {
  const run = (dt) => {
    let v = 0;
    for (let t = 0; t < 400; t += dt) v = follow(v, 0.2, dt, 120);
    return v;
  };
  assert.ok(Math.abs(run(8) - run(16)) < 0.004);
  assert.ok(follow(0, 20, 16, 120) < 0.5);
  let v = 0,
    n = 0;
  while (v !== 5 && n++ < 2000) v = follow(v, 5, 16, 120);
  assert.equal(v, 5);
});
test('The lens is a plain perspective view at first and a little planet at the end', () => {
  for (const rho of [0.1, 0.5, 1, 1.9]) {
    assert.ok(Math.abs(lensAngle(rho, 1.34, 0) - Math.atan(rho / 1.34)) < 1e-12);
    assert.ok(Math.abs(lensAngle(rho, 0.3, 1) - 2 * Math.atan(rho / 0.6)) < 1e-9);
  }
  const plan = layout(16 / 9),
    end = worldAt(7.2, 16 / 9, plan);
  // 收拢后，地平线正好落在小行星的边缘。
  assert.ok(Math.abs(lensAngle(plan.planet.r, end.focal, end.back) - Math.PI / 2) < 0.01);
});
test('The portrait leaves the hero exactly where the page placed it', () => {
  const from = { x: 0.9, y: -0.1, w: 0.6, h: 1.1 };
  assert.deepEqual(personAt(0, from, layout(16 / 9)), from);
  assert.deepEqual(personAt(1, from, layout(16 / 9)), layout(16 / 9).person);
});
/** 读出 woff2 实际包含的字符。 */
function covered(file) {
  let at = 48;
  const base128 = () => {
    let v = 0,
      byte;
    do {
      byte = file[at++];
      v = v * 128 + (byte & 127);
    } while (byte & 128);
    return v;
  };
  // 表名用编号表示：cmap 是 0，glyf 是 10，loca 是 11，63 表示后面跟着四字节的名字。
  let start = 0,
    offset = 0;
  for (let n = file.readUInt16BE(12); n--;) {
    const flags = file[at++],
      tag = flags & 63;
    if (tag === 63) at += 4;
    const plain = base128(),
      changed = tag === 10 || tag === 11 ? flags >> 6 !== 3 : flags >> 6 !== 0;
    const size = changed ? base128() : plain;
    if (tag === 0) start = offset;
    offset += size;
  }
  const cmap = brotliDecompressSync(file.subarray(at, at + file.readUInt32BE(20))).subarray(start);
  const found = new Set();
  for (let i = 0; i < cmap.readUInt16BE(2); i++) {
    const t = cmap.readUInt32BE(8 + i * 8);
    if (cmap.readUInt16BE(t) === 4) {
      const segs = cmap.readUInt16BE(t + 6);
      for (let s = 0; s < segs; s += 2) {
        const end = cmap.readUInt16BE(t + 14 + s),
          from = cmap.readUInt16BE(t + 16 + segs + s);
        for (let c = from; c <= end && c < 0xffff; c++) found.add(String.fromCodePoint(c));
      }
    } else if (cmap.readUInt16BE(t) === 12) {
      for (let g = 0; g < cmap.readUInt32BE(t + 12); g++) {
        const from = cmap.readUInt32BE(t + 16 + g * 12),
          end = cmap.readUInt32BE(t + 20 + g * 12);
        for (let c = from; c <= end; c++) found.add(String.fromCodePoint(c));
      }
    }
  }
  return found;
}
test('Images, notes and headline glyphs behind the stage all exist', () => {
  const at = (p) => new URL('../public' + p, import.meta.url);
  const list = [
    ...LAYERS.flatMap((l) => l.options.map((o) => o.src)),
    ...STRIPS.map((s) => s.src),
    ...['steps', 'steps-m', 'master', 'world', 'world-m', 'planet', 'portrait-relief'].map(
      (n) => `/images/orb/${n}.webp`,
    ),
    '/fonts/moon-sans.woff2',
  ];
  for (const path of list) assert.ok(existsSync(at(path)), path);
  for (const skill of profile.skills) assert.ok(NOTES[skill], skill);
  // 直接读字体文件：只改了字表、忘了重新生成时也能发现。
  const glyphs = covered(readFileSync(at('/fonts/moon-sans.woff2')));
  for (const c of readFileSync(at('/fonts/moon-sans.txt'), 'utf8').trim())
    assert.ok(glyphs.has(c), `moon-sans.txt 里的「${c}」不在 woff2 里，需要重新生成`);
  const read = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
  const lines = [...read('features/orb/Story.tsx').matchAll(/lines=\{\[([^\]]+)\]\}/g)]
    .map((m) => m[1])
    .concat(
      [...read('features/orb/Story.tsx').matchAll(/\[\d+, '([^']+)'\]/g)].map((m) => m[1]),
      CHAPTERS.map((c) => c[1]),
      projects.map((p) => p.title),
      profile.skills,
    )
    .join('');
  const missing = [...lines].filter(
    (c) => /[\u3001-\u9fff\uff00-\uffef]/.test(c) && !glyphs.has(c),
  );
  assert.deepEqual(missing, [], '重新生成 public/fonts/moon-sans.woff2');
});
test('The reader dial maps a full turn to the whole artwork without wrapping', () => {
  const box = { left: 0, top: 0, width: 100, height: 100 };
  assert.equal(dialRatio(box, 50, 0), 0);
  assert.equal(dialRatio(box, 100, 50), 0.25);
  assert.equal(dialRatio(box, 50, 100), 0.5);
  assert.equal(dialRatio(box, 0, 50), 0.75);
  assert.equal(dialRatio(box, 49, 0, 0.02), 0);
  assert.equal(dialRatio(box, 51, 0, 0.98), 1);
  assert.equal(frameWindow(5000, 900, 100, 5000).end > 0, true);
  assert.deepEqual(splitTitle('启幕盛典'), ['启幕', '盛典']);
  assert.equal(splitTitle('全运会接待回顾').join(''), '全运会接待回顾');
});
test('The film opens as one growing circle and settles to the scrolled side', () => {
  let last = 0;
  for (let p = 0.02; p <= 1; p += 0.02) {
    assert.ok(aperture(p) >= last);
    last = aperture(p);
  }
  // 快张满时，圆要盖住离圆心最远的角，否则改成不裁切的那一帧会跳。
  const [, size, x, y] = rise(0.9999)
    .clip.match(/^circle\(([\d.]+)% at ([\d.]+)% ([\d.]+)%\)$/)
    .map((v) => Number(v) / 100);
  for (const [w, h] of SCREENS) {
    const radius = (size * Math.hypot(w, h)) / Math.SQRT2;
    assert.ok(radius >= Math.hypot(w * Math.max(x, 1 - x), h * Math.max(y, 1 - y)), `${w}×${h}`);
  }
  assert.equal(rise(0).alpha, 0);
  assert.equal(rise(1).clip, 'none');
  assert.equal(rise(0.5, true).clip, 'none');
  assert.equal(settleTarget(0.03, 1), 0);
  assert.equal(settleTarget(0.97, -1), 1);
  assert.equal(settleTarget(0.5, 1), 1);
  assert.equal(settleTarget(0.5, -1), 0);
});
test('The page wipe is an eclipse: open at both ends and fully dark in the middle', () => {
  assert.equal(eclipse(0).shade, 0);
  assert.ok(eclipse(0.5).shade >= 1 && eclipse(0.5).hole === 0);
  assert.equal(eclipse(0.5).rise, 1);
  assert.ok(eclipse(1).hole >= 1);
});
