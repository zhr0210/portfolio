import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';
import {
  CHAPTERS,
  DREAM,
  END,
  FRAMES,
  SCENES,
  STOPS,
  WORKS,
  WORKS_AT,
  WORKS_END,
  chapterFor,
  dreamAt,
  follow,
  fromEdge,
  irisAt,
  pixelsAt,
  playing,
  presence,
  reelAt,
  rest,
  sceneAt,
  sceneFor,
  weight,
  workStop,
} from '../src/features/round/score.ts';
import { beadAt, discAt, finaleAt, heroOrb, layout, printAt } from '../src/features/round/pose.ts';
import { fit, flow } from '../src/features/round/typeset.ts';
import { ball, disc, palette, sheet, spark } from '../src/features/round/pixels.ts';
import { BARS, spectrum, tone } from '../src/features/round/grade.ts';
import { CARDS, HALF, PASSAGE, PLATE, REEL, SHOT } from '../src/features/round/assets.ts';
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
  [320, 568],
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
  assert.equal(chapterFor('grade'), 'type');
  assert.equal(chapterFor('color'), 'pieces');
});
test('With reduced motion the picture always belongs to the chapter being read', () => {
  for (let p = 0; p <= END; p += 0.01)
    assert.equal(sceneAt(rest(p)), sceneAt(p), `picture at ${p.toFixed(2)}`);
  // 章节之间换姿态，只能发生在明暗降到 0 的分界处。
  for (let p = 0; p <= END; p += 0.01)
    if (sceneAt(p) !== sceneAt(p + 0.01)) assert.ok(fromEdge(p) < 0.02);
});
test('The first frame of the light uses the same width rule as the hero page', () => {
  assert.equal(heroOrb(1, layout(1, true).small).x, 0.76);
  assert.equal(heroOrb(820 / 1180, layout(820 / 1180, false).small).x, (0.7 * 820) / 1180);
});
test('Old addresses still resolve and unknown ones do not', () => {
  assert.equal(sceneFor('profile'), 'me');
  assert.equal(sceneFor('method'), 'type');
  assert.equal(sceneFor('ai'), 'dream');
  assert.equal(sceneFor('evidence'), 'pieces');
  assert.equal(sceneFor('footer'), 'contact');
  // works 是作品空间的地址，不归首页管。
  for (const id of ['', 'works', 'constructor', null, 3]) assert.equal(sceneFor(id), null);
});

for (const [w, h] of SCREENS)
  test(`The circle never jumps or leaves the picture: ${w}×${h}`, () => {
    const a = w / h,
      plan = layout(a, a < 0.8, h < (a < 0.8 ? 700 : 480)),
      dot = { x: -0.2 * a, y: -0.1, r: 0.05 };
    let last = discAt(0, a, plan, dot);
    const start = heroOrb(a, plan.small);
    assert.deepEqual([last.x, last.y, last.r], [start.x, start.y, start.r]);
    // 主圆从英雄页一直走到真盘子，之后由像素接手。
    for (let p = 0.005; p <= 10.2; p += 0.005) {
      const now = discAt(p, a, plan, dot);
      for (const key of ['x', 'y', 'r'])
        assert.ok(Math.abs(now[key] - last[key]) < 0.12, `${key} jumps at ${p.toFixed(2)}`);
      assert.ok(now.r > 0);
      if (p > 0.92) {
        assert.ok(Math.abs(now.x) + now.r <= a * 1.02, `off screen at ${p.toFixed(2)}`);
        assert.ok(Math.abs(now.y) + now.r <= 1, `off screen at ${p.toFixed(2)}`);
      }
      last = now;
    }
    const end = finaleAt(END, a, plan, dot);
    assert.ok(Math.abs(end.x - dot.x) + Math.abs(end.y - dot.y) + Math.abs(end.r - dot.r) < 1e-6);
    for (let i = 0; i < WORKS; i++) {
      const r = printAt(i, a, plan);
      assert.ok(Math.abs(r.x) + r.w <= a && Math.abs(r.y) + r.h <= 1, `work ${i}`);
    }
  });
test('The white bead starts on the lens ring and grows back into the whole circle', () => {
  const plan = layout(16 / 9),
    dot = { x: 0, y: 0, r: 0.05 };
  const at = (p, tint = { x: 0.4, y: 0.2 }) => {
    const d = discAt(p, 16 / 9, plan, dot);
    return [beadAt(p, d, tint, plan), d];
  };
  const [bead, lens] = at(STOPS.lens);
  assert.ok(bead.on && Math.hypot(bead.x - lens.x, bead.y - lens.y) > lens.r);
  const [puck, grade] = at(STOPS.grade);
  assert.ok(Math.abs(puck.x - grade.x - 0.4 * grade.r) < 1e-9);
  const [full, d] = at(7.7);
  assert.ok(Math.abs(full.r - d.r) < 1e-9 && Math.abs(full.x - d.x) < 1e-9);
});
test('The blades shut before the photo appears, and open past the rim before the cut', () => {
  assert.ok(irisAt(3.3) > 1 && irisAt(4.7) > 1);
  assert.ok(irisAt(3.66) < 0.05);
  assert.ok(irisAt(STOPS.lens) > 0.6 && irisAt(STOPS.lens) < 0.9);
});
test('The reel and the picture stack only ever run forward and end on their last frame', () => {
  const count = CARDS.length + 1;
  let frame = 0,
    card = 0;
  for (let p = 4.7; p < 10.4; p += 0.01) {
    assert.ok(reelAt(p) >= frame && dreamAt(p, count) >= card - 1e-9);
    frame = reelAt(p);
    card = dreamAt(p, count);
  }
  assert.equal(frame, FRAMES - 1);
  assert.equal(card, count);
  assert.equal(dreamAt(DREAM.to, count), count - 1);
});
test('Pixels move from plate to sphere to every work in order without skipping back', () => {
  let last = 0;
  for (let p = 10; p <= END; p += 0.01) {
    const { from, to, t } = pixelsAt(p);
    assert.ok(t >= 0 && t <= 1 && to - from >= 0 && to - from <= 1);
    const now = from + (to - from) * t;
    assert.ok(now >= last - 1e-6, `back at ${p.toFixed(2)}`);
    assert.ok(now - last < 0.12, `jump at ${p.toFixed(2)}`);
    last = now;
  }
  assert.equal(last, WORKS + 2);
  for (let i = 0; i < WORKS; i++) {
    assert.equal(playing(workStop(i)).index, i);
    const { from, to, t } = pixelsAt(workStop(i));
    assert.equal(from + (to - from) * t, i + 2);
  }
  assert.ok(WORKS_AT < WORKS_END && projects.length === WORKS);
});
test('Text flows around the circle: nothing is lost, overlaps it or starts a line badly', () => {
  for (const [w, h, r] of [
    [1296, 560, 125],
    [350, 520, 66],
  ]) {
    const page = { left: 20, right: 20 + w, top: 80, bottom: 80 + h };
    const size = fit(PASSAGE.text, PASSAGE.head, page, r);
    assert.ok(size > 11);
    for (const [u, v] of [
      [0.5, 0.5],
      [0.1, 0.3],
      [0.95, 0.8],
      [-1, 0],
    ]) {
      const c = { x: page.left + w * u, y: page.top + h * v, r };
      const slots = flow(PASSAGE.text, PASSAGE.head, page, size, c);
      const glyphs = [...PASSAGE.text];
      slots.forEach((s, i) => {
        const dx = Math.max(s.x - c.x, c.x - s.x - s.size, 0),
          dy = Math.max(s.y - c.y, c.y - s.y - s.size, 0);
        // 句末标点允许挂出去，汉字不许碰到圆。
        if (!/[，。]/.test(glyphs[i]))
          assert.ok(Math.hypot(dx, dy) >= r - 0.6, `${glyphs[i]} ${i}`);
        if (i && s.y > slots[i - 1].y)
          assert.ok(!/[，。]/.test(glyphs[i]), `line starts with ${i}`);
      });
    }
  }
  assert.equal([...PASSAGE.text].slice(0, PASSAGE.head).join(''), PASSAGE.headline);
  for (const p of projects) assert.ok(PASSAGE.text.includes(p.decision));
});
test('Every cloud holds the same pixels, sorted from dark to light', () => {
  const cols = 20,
    rows = 26,
    count = cols * rows;
  const data = new Uint8ClampedArray(count * 4).map((_, i) => (i * 73) % 256);
  const list = [
    sheet(data, cols, rows),
    disc(data, cols, count),
    ball([sheet(data, cols, rows)], count),
    spark(count),
  ];
  for (const cloud of list) {
    assert.equal(cloud.place.length, count * 3);
    assert.equal(cloud.color.length, count * 3);
    assert.ok(cloud.place.every((v) => Math.abs(v) <= 1.0001));
  }
  // 色球要铺满：上下左右前后都有点。
  const globe = list[2].place;
  for (let axis = 0; axis < 3; axis++) {
    const along = globe.filter((_, i) => i % 3 === axis);
    assert.ok(Math.min(...along) < -0.8 && Math.max(...along) > 0.8, `axis ${axis}`);
  }
  assert.equal(palette(data).length, 5);
});
test('Grading pushes highlights towards the chosen colour and leaves the neutral look alone', () => {
  assert.deepEqual(tone([0.5, 0.5, 0.5], { x: 0, y: 0 }), [0.5, 0.5, 0.5]);
  const bright = tone([0.8, 0.8, 0.8], { x: 0.9, y: 0 }),
    dark = tone([0.1, 0.1, 0.1], { x: 0.9, y: 0 });
  assert.ok(bright[0] > bright[2] && dark[0] < dark[2]);
  const red = new Uint8ClampedArray([200, 30, 30, 255]);
  const bars = spectrum(red, { x: 0, y: 0 });
  assert.equal(bars.length, BARS);
  assert.equal(bars.indexOf(Math.max(...bars)), 0);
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
    ...CARDS.flatMap((c) => [`/images/round/${c.id}.webp`, `/images/round/m/${c.id}.webp`]),
    ...[PLATE.src, SHOT.src, SHOT.depth, REEL.src, REEL.small],
    '/fonts/moon-sans.woff2',
  ];
  for (const path of list) assert.ok(existsSync(at(path)), path);
  assert.equal(new Set(CARDS.map((c) => c.id)).size, CARDS.length);
  assert.ok(CARDS.every((c) => HALF[c.shape]));
  assert.equal(REEL.from.length, FRAMES);
  assert.ok(REEL.from.every((i) => projects[i - 1]));
  for (const skill of profile.skills) assert.ok(NOTES[skill], skill);
  // 直接读字体文件：只改了字表、忘了重新生成时也能发现。
  const glyphs = covered(readFileSync(at('/fonts/moon-sans.woff2')));
  for (const c of readFileSync(at('/fonts/moon-sans.txt'), 'utf8').trim())
    assert.ok(glyphs.has(c), `moon-sans.txt 里的「${c}」不在 woff2 里，需要重新生成`);
  const read = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
  const lines = [...read('features/round/Story.tsx').matchAll(/lines=\{\[([^\]]+)\]\}/g)]
    .map((m) => m[1])
    .concat(
      [...read('features/round/Story.tsx').matchAll(/Glyphs text="([^"]+)"/g)].map((m) => m[1]),
      CHAPTERS.map((c) => c[1]),
      projects.map((p) => p.title),
      CARDS.map((c) => c.name),
      PASSAGE.text,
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
