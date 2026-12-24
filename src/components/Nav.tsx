import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { CHAPTERS } from '../hooks/useSequence.js';
import { moonAt, moons } from '../features/round/rail';
import { navigateScene } from '../lib/ui.js';
import Icon from './Icon.jsx';

const say = (name: string, detail?: unknown) =>
  window.dispatchEvent(new CustomEvent(name, { detail }));
const canOpen = () => {
  const d = document.body.dataset;
  return !d.introActive && !d.overlayOpen && !d.film && !d.spaceSwitching;
};

export default function Nav({
  active,
  space,
  view,
}: {
  active: string;
  space: string;
  view: string;
}) {
  const [open, setOpen] = useState(false);
  const current =
    space === 'works'
      ? view === 'list'
        ? { label: '长图索引', en: 'Index' }
        : { label: '作品全景', en: 'Panorama' }
      : (CHAPTERS.find((c) => c.id === active) ?? CHAPTERS[0]);
  return (
    <>
      <nav className="site-nav" aria-label="页内导航">
        <button
          className="nav-chapter"
          onClick={() => navigateScene(space === 'about' ? 'hero' : 'works')}
          aria-label={space === 'about' ? '回到开场' : '回到作品全景'}
        >
          <span>{current.label}</span>
          <small lang="en">{current.en}</small>
        </button>
        {space === 'about' && <Moons active={active} />}
        <button
          id="menu-toggle"
          className="menu-trigger"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => canOpen() && setOpen(true)}
        >
          MENU
        </button>
      </nav>
      {open && <Menu space={space} active={active} onClose={() => setOpen(false)} />}
    </>
  );
}

/** 一个圆点对应一章，读到哪一章，那一个就由亏转满。可点、可拖动，也可用方向键。 */
function Moons({ active }: { active: string }) {
  const track = useRef<HTMLDivElement>(null);
  const index = Math.max(
    0,
    moons.findIndex((m) => m.id === active),
  );
  const down = useRef(0);
  const seek = (x: number) => {
    const r = track.current!.getBoundingClientRect(),
      half = r.width / moons.length / 2;
    say('story-seek', moonAt((x - r.left - half) / (r.width - half * 2)));
  };
  return (
    <div
      ref={track}
      className="moons"
      role="slider"
      tabIndex={0}
      aria-label="浏览进度"
      aria-valuemin={1}
      aria-valuemax={moons.length}
      aria-valuenow={index + 1}
      aria-valuetext={CHAPTERS[index].label}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        down.current = e.clientX;
      }}
      onPointerMove={(e) => {
        if (
          e.currentTarget.hasPointerCapture(e.pointerId) &&
          Math.abs(e.clientX - down.current) > 4
        ) {
          down.current = -99;
          seek(e.clientX);
        }
      }}
      onPointerUp={(e) => {
        if (down.current < 0) return;
        const r = e.currentTarget.getBoundingClientRect();
        const i = Math.floor(((e.clientX - r.left) / r.width) * moons.length);
        navigateScene(moons[Math.min(moons.length - 1, Math.max(0, i))].id);
      }}
      onKeyDown={(e) => {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const next = moons[index + step];
        if (next) navigateScene(next.id);
      }}
    >
      {moons.map((m, i) => (
        <i
          key={m.id}
          data-on={i === index || undefined}
          style={{ '--from': m.from, '--to': m.to } as CSSProperties}
        />
      ))}
    </div>
  );
}

/** 菜单不换页：停在哪一项，身后的光就走到哪一章。 */
function Menu({ space, active, onClose }: { space: string; active: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const chosen = useRef<string | null>(null);
  const opening = useRef(false);
  const current = space === 'works' ? 'works' : active;
  /** 指针离得越近，字越粗，和章节标题对光的反应一致。 */
  const weigh = (y: number | null) => {
    dialog.current!.querySelectorAll<HTMLElement>('li button').forEach((el) => {
      const r = el.getBoundingClientRect();
      const near =
        y === null
          ? el.hasAttribute('aria-current')
            ? 1
            : 0
          : Math.exp(-Math.pow((r.top + r.height / 2 - y) / (r.height * 1.25), 2));
      el.style.setProperty('--ink-weight', String(Math.round(160 + near * 740)));
    });
  };
  useEffect(() => {
    const el = dialog.current!;
    document.body.dataset.menu = 'true';
    el.showModal();
    weigh(null);
    opening.current = true;
    el.querySelector<HTMLElement>('[aria-current]')?.focus({ preventScroll: true });
    opening.current = false;
    return () => {
      delete document.body.dataset.menu;
    };
  }, []);
  const preview = (id: string | null) => {
    if (space === 'about') say('story-preview', id === 'works' ? null : id);
  };
  const choose = (id: string) => {
    chosen.current = id;
    dialog.current!.close();
  };
  return (
    <dialog
      ref={dialog}
      className="menu"
      aria-label="章节"
      onKeyDown={(e) => {
        // 菜单打开时，滚动键只在菜单里移动焦点，不带动身后的页面。
        const items = [...e.currentTarget.querySelectorAll<HTMLElement>('li button')];
        const at = items.indexOf(document.activeElement as HTMLElement);
        const to = {
          ArrowDown: at + 1,
          ArrowUp: at < 0 ? items.length - 1 : at - 1,
          Home: 0,
          PageUp: 0,
          End: items.length - 1,
          PageDown: items.length - 1,
        }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        items[(to + items.length) % items.length].focus();
      }}
      onClose={() => {
        const id = chosen.current;
        if (id && space === 'about' && id !== 'works') say('story-land', id);
        else {
          preview(null);
          if (id) navigateScene(id);
        }
        onClose();
      }}
    >
      <form method="dialog">
        <button className="menu-close" aria-label="关闭菜单">
          <Icon name="close" size={26} />
        </button>
      </form>
      <ul
        onPointerMove={(e) => e.pointerType === 'mouse' && weigh(e.clientY)}
        onPointerLeave={() => {
          weigh(null);
          preview(null);
        }}
      >
        {CHAPTERS.map((c, i) => (
          <li key={c.id} style={{ '--n': i } as CSSProperties}>
            <button
              aria-current={current === c.id ? 'location' : undefined}
              onPointerEnter={(e) => e.pointerType === 'mouse' && preview(c.id)}
              onFocus={(e) => {
                if (opening.current || !e.currentTarget.matches(':focus-visible')) return;
                preview(c.id);
                const r = e.currentTarget.getBoundingClientRect();
                weigh(r.top + r.height / 2);
              }}
              onClick={() => choose(c.id)}
            >
              <i aria-hidden />
              <span>{c.label}</span>
              <small lang="en">{c.en}</small>
            </button>
          </li>
        ))}
      </ul>
    </dialog>
  );
}
