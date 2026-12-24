import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { CHAPTERS } from '../hooks/useSequence.js';
import { STOPS, END, type SceneId } from '../features/movable/score';
import { navigateScene } from '../lib/ui.js';
import Icon from './Icon.jsx';

const say = (name: string, detail?: unknown) =>
  window.dispatchEvent(new CustomEvent(name, { detail }));
const canOpen = () => {
  const d = document.body.dataset;
  return !d.introActive && !d.overlayOpen && !d.film && !d.spaceSwitching;
};
const TICKS = 57;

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
          <span className="flap" key={current.label}>
            {current.label}
          </span>
          <small lang="en">{current.en}</small>
        </button>
        {space === 'about' && <Ruler active={active} />}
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

/** 顶部标尺：刻度在播放头附近隆起，和墙上的方块是同一种手感。可拖动，也可用方向键。 */
function Ruler({ active }: { active: string }) {
  const track = useRef<HTMLDivElement>(null);
  const label = CHAPTERS.find((c) => c.id === active)?.label ?? '';
  const seek = (x: number) => {
    const r = track.current!.getBoundingClientRect();
    say('story-seek', Math.min(1, Math.max(0, (x - r.left) / r.width)));
  };
  const chapters = CHAPTERS.filter((c) => c.id !== 'works');
  const index = Math.max(
    0,
    chapters.findIndex((c) => c.id === active),
  );
  return (
    <div
      ref={track}
      className="ruler"
      role="slider"
      tabIndex={0}
      aria-label="浏览进度"
      aria-valuemin={1}
      aria-valuemax={chapters.length}
      aria-valuenow={index + 1}
      aria-valuetext={label}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        seek(e.clientX);
      }}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && seek(e.clientX)}
      onKeyDown={(e) => {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const next = chapters[index + step];
        if (next) navigateScene(next.id);
      }}
    >
      {Array.from({ length: TICKS }, (_, i) => (
        <i key={i} style={{ '--at': i / (TICKS - 1) } as CSSProperties} />
      ))}
      {chapters.map((c) => (
        <b key={c.id} style={{ '--at': STOPS[c.id as SceneId] / END } as CSSProperties} />
      ))}
    </div>
  );
}

/** 菜单不换页：停在哪一项，身后的墙就走到哪一章。 */
function Menu({ space, active, onClose }: { space: string; active: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const chosen = useRef<string | null>(null);
  const opening = useRef(false);
  useEffect(() => {
    const el = dialog.current!;
    document.body.dataset.menu = 'true';
    el.showModal();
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
      <ul onPointerLeave={() => preview(null)}>
        {CHAPTERS.map((c, i) => (
          <li key={c.id} style={{ '--n': i } as CSSProperties}>
            <button
              aria-current={
                (space === 'works' ? 'works' : active) === c.id ? 'location' : undefined
              }
              onPointerEnter={(e) => e.pointerType === 'mouse' && preview(c.id)}
              onFocus={(e) =>
                !opening.current && e.currentTarget.matches(':focus-visible') && preview(c.id)
              }
              onClick={() => choose(c.id)}
            >
              <span>{c.label}</span>
              <small lang="en">{c.en}</small>
            </button>
          </li>
        ))}
      </ul>
    </dialog>
  );
}
