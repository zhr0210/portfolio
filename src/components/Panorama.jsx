import React from 'react';
import { createPortal } from 'react-dom';
import { useGallery } from '../hooks/useGallery';
import { projects, frames, categories } from '../data/projects.js';
import { useScrollLock } from '../lib/ui.js';
import { Folio } from '../features/gallery/Folio';
import { ReelBridge, useFilmScroll } from '../features/reel/ReelBridge';
import Icon from './Icon.jsx';
import Preview from './WorkPreview.jsx';
function ViewIcon({ list = false }) {
  return (
    <svg
      width={18}
      height={18}
      viewBox={'0 0 24 24'}
      fill={'none'}
      stroke={'currentColor'}
      strokeWidth={1.35}
      aria-hidden
    >
      {list ? (
        <path d="M2 5 9 3l6 2 7-2v16l-7 2-6-2-7 2ZM9 3v16m6 2V5" />
      ) : (
        [
          <rect key={1} x={3} y={3} width={7} height={7} rx={1} />,
          <rect key={2} x={14} y={3} width={7} height={7} rx={1} />,
          <rect key={3} x={3} y={14} width={7} height={7} rx={1} />,
          <rect key={4} x={14} y={14} width={7} height={7} rx={1} />,
        ]
      )}
    </svg>
  );
}
function Panorama({ active, reduced, onView }) {
  const canvas = React.useRef(null);
  const opener = React.useRef(null);
  const [folioId, setFolioId] = React.useState(5);
  const [paused, setPaused] = React.useState(false);
  const [view, setView] = React.useState('sphere'),
    [filter, setFilter] = React.useState('全部作品'),
    [filterOpen, setFilterOpen] = React.useState(false);
  const [selection, setSelection] = React.useState(null),
    [ready, setReady] = React.useState(false),
    [fallback, setFallback] = React.useState(false);
  useScrollLock(filterOpen);
  const sphere = view === 'sphere' && !fallback;
  const { track, phase, go } = useFilmScroll(active && sphere, !!selection || filterOpen, reduced);
  const filtered = projects.filter((p) => filter === '全部作品' || p.category === filter);
  const close = React.useCallback(() => {
    setSelection(null);
    setPaused(false);
    const target = opener.current;
    opener.current = null;
    if (target)
      requestAnimationFrame(() => {
        if (!document.body.dataset.overlayOpen && target.isConnected)
          target.focus({ preventScroll: true });
      });
  }, []);
  const open = React.useCallback((hit) => {
    if (!opener.current) {
      const target = document.activeElement;
      opener.current = target?.closest('.folio') ? target : canvas.current;
    }
    setSelection(hit);
    setFilterOpen(false);
    setFolioId(hit.project.id);
  }, []);
  const frameIds = React.useMemo(
    () =>
      frames
        .filter((f) =>
          projects.some(
            (p) => p.id === f.projectId && (filter === '全部作品' || p.category === filter),
          ),
        )
        .map((f) => f.id),
    [filter],
  );
  const engine = useGallery(canvas, {
    enabled: active && sphere && phase !== 'film',
    locked: !!selection || filterOpen || phase !== 'gallery',
    frameIds,
    onOpen: open,
    onReady: () => {
      setReady(true);
      window.dispatchEvent(new Event('gallery-ready'));
    },
    onError: (error) => {
      console.warn('Gallery compatibility:', error.message);
      setFallback(true);
      setView('list');
    },
  });

  React.useEffect(() => {
    if (!active) {
      close();
      setFilterOpen(false);
    }
  }, [active]);
  React.useEffect(() => {
    if (!filterOpen) return;
    const key = (e) => {
      if (e.key === 'Escape') {
        setFilterOpen(false);
        document.getElementById('filter-toggle')?.focus();
      }
    };
    const outside = (e) => {
      if (!e.target.closest('.panorama-filter')) setFilterOpen(false);
    };
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', outside);
    return () => {
      document.removeEventListener('keydown', key);
      document.removeEventListener('pointerdown', outside);
    };
  }, [filterOpen]);
  React.useLayoutEffect(() => {
    onView?.(view);
    window.dispatchEvent(
      new CustomEvent('works-view-change', {
        detail: view,
      }),
    );
  }, [view]);
  React.useEffect(() => {
    const reset = () => {
      close();
      setFilterOpen(false);
      setView(fallback ? 'list' : 'sphere');
    };
    window.addEventListener('works-reset-view', reset);
    return () => window.removeEventListener('works-reset-view', reset);
  }, [close, fallback]);
  React.useEffect(() => {
    const focus = (e) => {
      const d = e.detail || {};
      close();
      setView(fallback ? 'list' : 'sphere');
      setFilterOpen(false);
      if (d.category && categories.includes(d.category)) setFilter(d.category);
      if (d.projectId) {
        setFilter('全部作品');
        const project = projects.find((p) => p.id === d.projectId);
        if (project)
          open({
            project,
            frame: frames.find((f) => f.projectId === project.id),
          });
      }
    };
    window.addEventListener('works-open-project', focus);
    return () => window.removeEventListener('works-open-project', focus);
  }, [close, open, fallback]);
  const changeView = (v) => {
    close();
    setFilterOpen(false);
    setView(v);
  };
  return (
    <div ref={track} className={'works-run' + (sphere ? '' : ' is-list')}>
      <div className="works-stage">
        <section
          inert={phase !== 'gallery'}
          id={'scene-works'}
          className={'sequence-scene panorama-scene ' + (view === 'list' ? 'is-list' : '')}
          aria-label={'作品库，作品全景或折页'}
        >
          <canvas
            ref={canvas}
            className={'panorama-canvas'}
            style={{
              visibility: view === 'sphere' ? 'visible' : 'hidden',
            }}
            tabIndex={active && view === 'sphere' ? 0 : -1}
            role={'img'}
            aria-label={
              '作品全景。按住拖动探索，点击或按回车查看作品。方向键移动视野，向下滚动进入影像。'
            }
          />
          {view === 'sphere' && <div className={'panorama-vignette'} aria-hidden />}
          {!ready && !fallback && view === 'sphere' && (
            <div className={'panorama-loading'} role={'status'}>
              <span className={'loading-dot'} />
              {'正在准备作品…'}
            </div>
          )}
          {!sphere && (
            <>
              {fallback && (
                <p className="sr-only" role="status">
                  全景暂不可用，已切换到折页。
                </p>
              )}
              <Folio
                works={filtered}
                selected={folioId}
                select={setFolioId}
                open={open}
                reduced={reduced}
              />
            </>
          )}
          {createPortal(
            <div className={'panorama-controls flow-panorama-controls'}>
              <div className={'lens-view-group'}>
                <div className={'panorama-view-switch'} role={'group'} aria-label={'作品浏览模式'}>
                  <button
                    className={view === 'sphere' ? 'selected' : ''}
                    aria-pressed={view === 'sphere'}
                    aria-label={'沉浸网格模式'}
                    title={'沉浸网格'}
                    disabled={fallback}
                    onClick={() => changeView('sphere')}
                  >
                    <ViewIcon />
                  </button>
                  <button
                    className={view === 'list' ? 'selected' : ''}
                    aria-pressed={view === 'list'}
                    aria-label={'折页模式'}
                    title={'折页'}
                    onClick={() => changeView('list')}
                  >
                    <ViewIcon list />
                  </button>
                </div>
                {view === 'sphere' && (
                  <button
                    className={'lens-reset'}
                    aria-label={'全景视角归位'}
                    title={'视角归位'}
                    onClick={() => engine.current?.reset()}
                  >
                    <Icon name={'reset'} size={15} />
                  </button>
                )}
              </div>
              <div className={'panorama-filter'}>
                {filterOpen && (
                  <div
                    id={'works-filter-panel'}
                    className={'filter-popover'}
                    aria-label={'筛选作品类别'}
                  >
                    <header>
                      {'作品分类'}
                      <span>{'FILTER'}</span>
                    </header>
                    {categories.map((c) => {
                      const count =
                        c === '全部作品'
                          ? projects.length
                          : projects.filter((p) => p.category === c).length;
                      return (
                        <button
                          key={c}
                          className={filter === c ? 'selected' : ''}
                          aria-pressed={filter === c}
                          onClick={() => {
                            setFilter(c);
                            setFilterOpen(false);
                          }}
                        >
                          <span>{c}</span>
                          <span>{String(count).padStart(2, '0')}</span>
                          {filter === c && <i />}
                        </button>
                      );
                    })}
                  </div>
                )}
                <button
                  id={'filter-toggle'}
                  className={'filter-trigger'}
                  aria-expanded={filterOpen}
                  aria-controls={'works-filter-panel'}
                  onClick={() => setFilterOpen((v) => !v)}
                >
                  {filter === '全部作品' ? '筛选' : filter}
                  <span>{String(filtered.length).padStart(2, '0')}</span>
                </button>
              </div>
            </div>,
            document.body,
          )}
          <span className={'sr-only'} role={'status'} aria-live={'polite'}>
            {'当前显示 ' + filtered.length + ' 个作品。'}
          </span>
          {selection && (
            <Preview
              key={selection.project.id + '-' + selection.frame.id}
              selection={selection}
              autoPaused={paused}
              onPause={setPaused}
              onClose={close}
              onProject={open}
              available={filtered}
              reduced={reduced}
            />
          )}
        </section>
        {sphere && <ReelBridge phase={phase} go={go} origin={canvas} />}
      </div>
    </div>
  );
}
export default Panorama;
