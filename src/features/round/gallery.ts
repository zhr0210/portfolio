import { clamp, ease, mix, smooth, WALL } from './score';
import { SEED_R, SHEET, type Layout } from './pose';
import { print, RULES, TALL, wall, type Poster } from './poster';
import type { Rail } from './rail';

type Hand = { x: number; y: number; on: number };
type Tile = {
  poster: Poster;
  /** 换墙时翻到背面的那一张。 */
  next: Poster | null;
  flip: number;
  delay: number;
  x: number;
  y: number;
};
type Slot = { x: number; y: number; w: number };

const COLS = 4,
  GAP = 0.055;
/**
 * 海报墙：一张铺满屏幕的海报退成一面墙，再推进墙上另一张，里面的圆就是下一章的圆。
 * 每张海报都按圆的位置现画，所以全部跟着指针重排。
 */
export function gallery(canvas: HTMLCanvasElement, rail: Rail) {
  const c = canvas.getContext('2d')!;
  let w = 1,
    h = 1,
    dpr = 1,
    plan: Layout,
    floor = 1,
    rows = 4,
    first = 5,
    last = 9,
    seed = 3;
  let tiles: Tile[] = [];
  const held = { id: -1, k: 0, at: 0, x: 0.5, y: 0.7, own: false, pinned: false };

  const fill = () => {
    tiles = wall(COLS * rows, seed, first, last).map((poster) => ({
      poster,
      next: null,
      flip: 0,
      delay: 0,
      x: poster.x,
      y: poster.y,
    }));
  };
  function resize(width: number, height: number, next: Layout, ratio: number, title: number) {
    w = width;
    h = height;
    dpr = ratio;
    plan = next;
    // 竖屏的墙挂在标题上方。
    floor = title - h * 0.025;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const count = plan.phone ? 3 : 4;
    if (count !== rows || !tiles.length) {
      rows = count;
      last = plan.phone ? 6 : 9;
      if (held.id >= 0) release();
      fill();
    }
  }
  /** 墙摆好时，每张海报的位置。列与列往相反方向慢慢错开。 */
  function slot(id: number, q: number): Slot {
    const col = id % COLS,
      row = Math.floor(id / COLS);
    const step = (q - 5.6) * (col % 2 ? 0.5 : -0.5) + (col % 2 ? 0.34 : -0.1);
    if (plan.phone) {
      const pw = Math.max((floor + h * 0.05) / (3 * (TALL + GAP)), w / 3.7);
      return {
        x: w / 2 + (col - (COLS - 1) / 2) * pw * (1 + GAP) - pw / 2,
        y: floor + ((row - 2) * (TALL + GAP) - TALL + (step - 0.7) * 0.3) * pw,
        w: pw,
      };
    }
    const pw = (w * 0.59) / 3.35;
    return {
      x: w * 0.41 + col * pw * (1 + GAP),
      y: h / 2 + ((row - 1.5) * (TALL + GAP) - TALL / 2 + step) * pw,
      w: pw,
    };
  }
  /** 放大的那一张摆在墙的正中。 */
  function big(): Slot {
    const box = plan.phone
      ? { x: 0.5, y: (floor + 58) / 2 / h, w: w * 0.78, h: floor - 74 }
      : { x: 0.705, y: 0.52, w: w * 0.5, h: h * (h < 540 ? 0.76 : 0.8) };
    const pw = Math.min(box.w, box.h / TALL);
    return { x: box.x * w - pw / 2, y: box.y * h - (pw * TALL) / 2, w: pw };
  }
  /** 镜头从第一张退到整面墙，再推进最后一张。 */
  function camera(q: number) {
    const out = ease(WALL.flood + 0.34, WALL.out, q),
      back = ease(WALL.back, WALL.to, q);
    const aim = back > 0 ? last : first,
      home = slot(aim, q);
    const full = back > 0 ? (plan.matter.r * h) / 2 / SEED_R : Math.max(w, h * SHEET);
    const near = back > 0 ? back : 1 - out;
    const scale = home.w * Math.pow(full / home.w, near);
    const k = full === home.w ? near : (scale - home.w) / (full - home.w);
    // 圆心所在的点：墙上的位置与铺满时的位置之间。
    const cx = back > 0 ? (plan.matter.x / ((w / h) * 2) + 0.5) * w : w / 2,
      cy = back > 0 ? (0.5 - plan.matter.y / 2) * h : h / 2;
    const mx = mix(home.x + home.w / 2, cx, k),
      my = mix(home.y + (home.w * TALL) / 2, cy, k);
    return {
      near,
      back,
      aim,
      place: (id: number): Slot => {
        const s = slot(id, q),
          z = scale / home.w;
        return {
          x: mx + (s.x - home.x - home.w / 2) * z,
          y: my + (s.y - home.y - (home.w * TALL) / 2) * z,
          w: s.w * z,
        };
      },
    };
  }
  function sheet(tile: Tile, s: Slot, alpha: number, squash = 1) {
    if (s.x > w || s.y > h || s.x + s.w < 0 || s.y + s.w * TALL < 0) return;
    c.save();
    c.globalAlpha = alpha;
    c.setTransform(
      s.w * dpr * squash,
      0,
      0,
      s.w * dpr,
      (s.x + (s.w * (1 - squash)) / 2) * dpr,
      s.y * dpr,
    );
    c.beginPath();
    c.rect(0, 0, 1, TALL);
    c.clip();
    print(c, tile.poster, tile.x, tile.y);
    c.restore();
  }

  /** 顶上压暗一点，菜单才读得清。 */
  function shade(alpha: number) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.globalAlpha = alpha;
    const fall = c.createLinearGradient(0, 0, 0, 110);
    fall.addColorStop(0, '#080808');
    fall.addColorStop(0.5, '#080808c8');
    fall.addColorStop(1, '#08080800');
    c.fillStyle = fall;
    c.fillRect(0, 0, w, 110);
  }

  /** 返回是否还在动。 */
  function paint(q: number, dt: number, still: boolean, hand: Hand) {
    const on = q > WALL.flood && q < WALL.to && tiles.length > 0;
    canvas.style.visibility = on ? 'visible' : 'hidden';
    if (!on) {
      if (held.id >= 0) release();
      return false;
    }
    let busy = false;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.globalAlpha = 1;
    c.clearRect(0, 0, w, h);
    const flood = smooth(WALL.flood, WALL.flood + 0.3, q);
    if (flood < 1) {
      // 颜色从圆里漫出来，铺满就是第一张海报。
      const r0 = (plan.flood.r * h) / 2,
        lead = tiles[first].poster,
        reach = mix(r0, Math.hypot(w, h) / 2 + 4, flood);
      c.fillStyle = lead.inks[0];
      c.beginPath();
      c.arc(w / 2, h / 2, reach, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = lead.inks[1];
      c.beginPath();
      c.arc(w / 2, h / 2, r0, 0, Math.PI * 2);
      c.fill();
      shade(smooth(h / 2 - 60, h / 2 + 60, reach));
      return false;
    }
    if (Number.isNaN(held.at)) held.at = q;
    if (held.id >= 0 && Math.abs(q - held.at) > 0.06) release();
    const view = camera(q),
      px = (hand.x * 0.5 + 0.5) * w,
      py = (0.5 - hand.y * 0.5) * h;
    const free = 1 - smooth(0.02, 0.5, view.near);
    held.k += ((held.id >= 0 ? 1 : 0) - held.k) * (still ? 1 : 1 - Math.exp(-dt / 120));
    if (Math.abs((held.id >= 0 ? 1 : 0) - held.k) > 0.002) busy = true;
    else held.k = held.id >= 0 ? 1 : 0;
    const large = big();
    tiles.forEach((tile, id) => {
      const s = view.place(id),
        p = tile.poster;
      let gx = p.x,
        gy = p.y;
      const pinned = id === view.aim ? free : 1;
      // 没有指针时，滚动也会让它们重排。
      gx += Math.sin(q * 5.2 + id * 1.9) * 0.13 * pinned;
      gy += Math.cos(q * 4.1 + id * 2.3) * 0.15 * pinned;
      const mine = hand.on * pinned * (held.id >= 0 ? 0 : 1);
      if (mine > 0.001) {
        // 每张海报都把指针当成在自己里面，离得远的稍微偏一点，墙面才像一片波。
        const ux = plan.phone ? px / w : clamp((px / w - 0.38) / 0.6),
          uy = plan.phone ? clamp(py / floor) : py / h;
        gx = mix(gx, 0.12 + 0.76 * ux, mine);
        gy = mix(gy, TALL * (0.1 + 0.8 * uy), mine);
      }
      if (id === held.id) {
        const inside =
          px > large.x && px < large.x + large.w && py > large.y && py < large.y + large.w * TALL;
        if (inside && !held.pinned && hand.on > 0.4) {
          held.x = (px - large.x) / large.w;
          held.y = (py - large.y) / large.w;
          held.own = true;
        }
        if (held.own) {
          gx = held.x;
          gy = held.y;
        }
      }
      const far = Math.hypot(s.x + s.w / 2 - px, s.y + s.w * 0.7 - py) / Math.hypot(w, h);
      const ms = id === held.id ? 46 : 80 + far * 420,
        pull = still || (id === view.aim && view.near > 0.6) ? 1 : 1 - Math.exp(-dt / ms);
      tile.x += (gx - tile.x) * pull;
      tile.y += (gy - tile.y) * pull;
      if (Math.abs(gx - tile.x) + Math.abs(gy - tile.y) > 0.0016) busy = true;
      let squash = 1;
      if (tile.next) {
        tile.delay -= dt;
        if (tile.delay <= 0) tile.flip = still ? 1 : clamp(tile.flip + dt / 420);
        if (tile.flip >= 0.5 && tile.poster !== tile.next) tile.poster = tile.next;
        squash = Math.abs(Math.cos(tile.flip * Math.PI));
        if (tile.flip >= 1) {
          tile.next = null;
          tile.flip = 0;
        }
        busy = true;
      }
      const others = id === view.aim ? 1 : view.back ? 1 - smooth(0.25, 0.85, view.near) : 1;
      if (others <= 0.004) return;
      if (id === held.id && held.k > 0.02) return;
      sheet(tile, s, others, squash);
    });
    shade(1);
    if (held.k > 0.002) {
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.globalAlpha = held.k * 0.8;
      c.fillStyle = '#080808';
      c.fillRect(0, 0, w, h);
      if (held.id >= 0) {
        const s = view.place(held.id);
        sheet(
          tiles[held.id],
          {
            x: mix(s.x, large.x, held.k),
            y: mix(s.y, large.y, held.k),
            w: mix(s.w, large.w, held.k),
          },
          1,
        );
      }
    }
    return busy;
  }
  function release() {
    held.id = -1;
    held.own = false;
    rail.onPoster(-1);
  }
  function pick(id: number | undefined, q: number) {
    if (id === -1) return release();
    if (id === undefined) {
      // 已经拿着一张时，就把圆挪到别处，让它重排一次。
      if (held.id >= 0) {
        held.own = true;
        held.pinned = false;
        held.x = 0.16 + Math.random() * 0.68;
        held.y = TALL * (0.14 + Math.random() * 0.72);
        return;
      }
      const seen = tiles
        .map((_, i) => i)
        .filter((i) => i !== first && i !== last && slot(i, q).x + slot(i, q).w < w);
      id = seen[Math.floor(Math.random() * seen.length)];
    }
    held.id = id;
    held.at = NaN;
    held.own = held.pinned = false;
    rail.onPoster(id);
  }
  return {
    resize,
    paint,
    pick,
    click(x: number, y: number, q: number) {
      if (q < WALL.out - 0.06 || q > WALL.back + 0.1) return;
      const inside = (s: Slot) => x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.w * TALL;
      if (held.id >= 0) {
        // 点画面定住，移到按钮上时版面才不会跟着变；再点一下松开。
        if (inside(big())) held.pinned = !held.pinned;
        else release();
        return;
      }
      const view = camera(q),
        id = tiles.findIndex((_, i) => inside(view.place(i)));
      if (id >= 0) pick(id, q);
    },
    reprint() {
      if (held.id >= 0) release();
      seed++;
      const next = wall(COLS * rows, seed, first, last);
      tiles.forEach((tile, id) => {
        if (id === first || id === last) return;
        tile.next = next[id];
        tile.flip = 0;
        tile.delay = ((id % COLS) + Math.floor(id / COLS)) * 70;
      });
    },
    /** 印一张大的：和屏幕上看到的是同一张。 */
    save() {
      const tile = tiles[held.id];
      if (!tile) return Promise.resolve(null);
      const page = document.createElement('canvas');
      page.width = 1200;
      page.height = 1200 * TALL;
      const x = page.getContext('2d')!;
      x.scale(1200, 1200);
      print(x, tile.poster, tile.x, tile.y);
      return new Promise<Blob | null>((done) => page.toBlob(done, 'image/png'));
    },
    state: () => ({
      held: held.id,
      seed,
      rule: tiles[held.id] ? RULES[tiles[held.id].poster.rule].name : '',
      circles: tiles.map((t) => [t.x, t.y]),
      rects: tiles.map((_, i) => slot(i, 5.6)),
      big: big(),
    }),
  };
}
