import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';
import {
  BREAK,
  CHAPTERS,
  DREAM,
  END,
  FORM,
  LATER,
  LATER_END,
  MATTER_STOPS,
  SCENES,
  STOPS,
  WALL,
  chapterFor,
  dreamAt,
  follow,
  fromEdge,
  laterStop,
  matterAt,
  pixelsAt,
  playing,
  presence,
  rest,
  sceneAt,
  sceneFor,
  turnAt,
  weight,
} from '../src/features/round/score.ts';
import {
  SEED_R,
  discAt,
  finaleAt,
  heroOrb,
  isWide,
  lampOf,
  layout,
  printAt,
} from '../src/features/round/pose.ts';
import { GRID, SPAN, bridge, distance, twoOf } from '../src/features/round/glyph.ts';
import { RULES, TALL, print, wall } from '../src/features/round/poster.ts';
import { ball, palette, sheet, spark } from '../src/features/round/pixels.ts';
import { CARDS, HALF, LATER_LIST, MATTERS, PRISM } from '../src/features/round/assets.ts';
import { moonAt, moons } from '../src/features/round/rail.ts';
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
  assert.equal(chapterFor('matter'), 'form');
  assert.equal(chapterFor('light'), 'later');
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
  assert.equal(sceneFor('method'), 'form');
  assert.equal(sceneFor('ai'), 'dream');
  assert.equal(sceneFor('evidence'), 'later');
  assert.equal(sceneFor('footer'), 'contact');
  // works 是作品空间的地址，不归首页管。
  for (const id of ['', 'works', 'constructor', null, 3]) assert.equal(sceneFor(id), null);
});

for (const [w, h] of SCREENS)
  test(`The circle never jumps or leaves the picture: ${w}×${h}`, () => {
    const a = w / h,
      plan = layout(a, a < 0.8, h < (a < 0.8 ? 700 : 480)),
      dot = { x: -0.2 * a, y: -0.1, r: 0.05 };
    const disc = (p) => discAt(p, a, plan, dot, turnAt(p));
    let last = disc(0);
    const start = heroOrb(a, plan.small);
    assert.deepEqual([last.x, last.y, last.r], [start.x, start.y, start.r]);
    // 主圆从英雄页走到空白的圆，之后由像素接手。中间一段由海报自己画圆。
    for (let p = 0.005; p <= BREAK.from; p += 0.005) {
      const now = disc(p);
      const handed = p > WALL.flood && last.r === plan.flood.r;
      if (!handed)
        for (const key of ['x', 'y', 'r'])
          assert.ok(Math.abs(now[key] - last[key]) < 0.12, `${key} jumps at ${p.toFixed(2)}`);
      assert.ok(now.r > 0);
      if (p > 0.92) {
        assert.ok(Math.abs(now.x) + now.r <= a * 1.02, `off screen at ${p.toFixed(2)}`);
        assert.ok(Math.abs(now.y) + now.r <= 1, `off screen at ${p.toFixed(2)}`);
      }
      last = now;
    }
    // 灯走到铺满屏幕的那张海报时，大小正好是海报里的圆。
    const seed = disc(WALL.flood - 0.001);
    assert.ok(Math.abs(seed.r - 2 * SEED_R * Math.max(a, 1 / TALL)) < 1e-6 && seed.x === 0);
    assert.deepEqual(disc(WALL.to + 0.001), { ...plan.matter });
    const end = finaleAt(END, a, plan, dot);
    assert.ok(Math.abs(end.x - dot.x) + Math.abs(end.y - dot.y) + Math.abs(end.r - dot.r) < 1e-6);
    for (let i = 0; i < LATER; i++) {
      const r = printAt(i, a, plan);
      assert.ok(Math.abs(r.x) + r.w <= a && Math.abs(r.y) + r.h <= 1, `design ${i}`);
    }
  });
test('The sculpture turns from one glyph to the other and pauses at the corner', () => {
  assert.equal(turnAt(FORM.front), 0);
  assert.equal(turnAt(STOPS.form), 0.5);
  assert.equal(turnAt(FORM.side), 1);
  const plan = layout(16 / 9);
  const left = lampOf(0, plan),
    right = lampOf(1, plan);
  assert.ok(left.x < plan.form.x && right.x > plan.form.x);
});
test('Each material has a place to rest and the card stack only runs forward', () => {
  assert.equal(MATTER_STOPS.length, MATTERS.length);
  MATTER_STOPS.forEach((p, i) => {
    assert.equal(matterAt(p), i);
    assert.equal(sceneAt(p), 'matter');
  });
  const count = CARDS.length + 1;
  let card = 0;
  for (let p = 8.6; p < BREAK.from; p += 0.01) {
    assert.ok(dreamAt(p, count) >= card - 1e-9);
    card = dreamAt(p, count);
  }
  assert.equal(card, count);
  assert.equal(dreamAt(DREAM.to, count), count - 1);
});
test('Pixels move from white light to every imagined design in order without skipping back', () => {
  let last = 0;
  for (let p = 11; p <= END; p += 0.01) {
    const { from, to, t } = pixelsAt(p);
    assert.ok(t >= 0 && t <= 1 && to - from >= 0 && to - from <= 1);
    const now = from + (to - from) * t;
    assert.ok(now >= last - 1e-6, `back at ${p.toFixed(2)}`);
    assert.ok(now - last < 0.12, `jump at ${p.toFixed(2)}`);
    last = now;
  }
  assert.equal(last, LATER + 2);
  assert.equal(LATER_LIST.length, LATER);
  for (let i = 0; i < LATER; i++) {
    assert.equal(playing(laterStop(i)).index, i);
    const { from, to, t } = pixelsAt(laterStop(i));
    assert.equal(from + (to - from) * t, i + 2);
  }
  assert.ok(LATER_END < END);
});
test('The navigation dots land on the start of their chapters', () => {
  moons.forEach((m, i) => {
    assert.equal(sceneAt(moonAt(i / (moons.length - 1)) * END), m.id);
    assert.ok(m.from < m.to);
  });
});
test('A glyph becomes a signed distance and never leaves an empty row', () => {
  const ink = new Float32Array(GRID * GRID);
  // 上下两条横，中间空着：另一个字会在这里被切断。
  for (const [from, to] of [
    [40, 60],
    [190, 210],
  ])
    for (let y = from; y < to; y++) for (let x = 60; x < 190; x++) ink[y * GRID + x] = 1;
  const field = distance(ink),
    at = (x, y, f = field) => f[y * GRID + x];
  assert.ok(at(125, 50) < 0 && at(125, 120) > 0);
  const unit = (SPAN * 2) / GRID;
  assert.ok(Math.abs(at(125, 80) - 20 * unit) < unit * 1.5, 'distance is in glyph units');
  const whole = distance(bridge(ink)),
    pad = Math.ceil((GRID * (1 - 1 / SPAN)) / 2) + 1;
  for (let y = pad; y < GRID - pad; y++) {
    let solid = false;
    for (let x = 0; x < GRID; x++) if (at(x, y, whole) < 0) solid = true;
    assert.ok(solid, `row ${y} is empty`);
  }
  assert.deepEqual(bridge(new Float32Array(GRID * GRID)), new Float32Array(GRID * GRID));
  assert.deepEqual(twoOf(' 未 来的 '), ['未', '来']);
  assert.deepEqual(twoOf('👨‍👩‍👧A'), ['👨‍👩‍👧', 'A']);
  assert.deepEqual(twoOf('   '), []);
});
/** 记下画了什么，不真的画。 */
function recorder() {
  const log = [];
  const pen = new Proxy(
    {},
    {
      get: (_, key) =>
        key === 'log'
          ? log
          : (...args) => {
              log.push([key, ...args.filter((v) => typeof v === 'number')]);
            },
      set: (_, key, value) => {
        log.push([key, value]);
        return true;
      },
    },
  );
  return pen;
}
test('Every poster rule redraws when the circle moves and never draws a broken number', () => {
  const one = wall(16, 3, 5, 9),
    two = wall(16, 4, 5, 9);
  assert.ok(one[5].rule === 0 && one[9].rule === 0);
  assert.ok(one.some((p, i) => p.rule !== two[i].rule || p.inks !== two[i].inks));
  assert.ok(one.every((p, i) => i === 5 || i === 9 || p.rule > 0));
  RULES.forEach((rule, i) => {
    const poster = { ...one[0], rule: i };
    const draw = (x, y) => {
      const pen = recorder();
      print(pen, poster, x, y);
      for (const [name, ...args] of pen.log)
        for (const v of args)
          if (typeof v === 'number') assert.ok(Number.isFinite(v), `${rule.name} ${name}`);
      return JSON.stringify(pen.log);
    };
    assert.notEqual(draw(0.3, 0.4), draw(0.7, 1), rule.name);
    for (const [x, y] of [
      [0, 0],
      [1, TALL],
      [0.5, TALL / 2],
    ])
      draw(x, y);
    assert.equal(draw(0.4, 0.6), draw(0.4, 0.6), `${rule.name} is not stable`);
  });
});
test('Every cloud holds the same pixels, sorted from dark to light', () => {
  const cols = 20,
    rows = 26,
    count = cols * rows;
  const data = new Uint8ClampedArray(count * 4).map((_, i) => (i * 73) % 256);
  const list = [
    sheet(data, cols, rows),
    sheet(data, rows, cols),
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
    ...LATER_LIST.flatMap((c) => [`/images/later/${c.id}.webp`, `/images/later/m/${c.id}.webp`]),
    '/images/later/still-form.webp',
    ...MATTERS.map((_, i) => `/images/later/still-matter-${i}.webp`),
    '/fonts/moon-sans.woff2',
  ];
  for (const path of list) assert.ok(existsSync(at(path)), path);
  assert.equal(new Set(CARDS.map((c) => c.id)).size, CARDS.length);
  assert.ok(CARDS.every((c) => HALF[c.shape]));
  assert.ok(PRISM.every((id) => CARDS.some((c) => c.id === id)));
  assert.equal(LATER_LIST.filter((_, i) => isWide(i)).length, 3);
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
      LATER_LIST.flatMap((c) => [c.name, c.text]),
      MATTERS.flatMap((c) => [c.name, c.text]),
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
