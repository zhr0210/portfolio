const SPACES = [
  ['about', '关于我'],
  ['works', '作品'],
] as const;

export function SpaceDock({ space }: { space: string }) {
  return (
    <div className="space-dock" role="tablist" aria-label="关于我或作品" data-selected={space}>
      {SPACES.map(([id, label]) => (
        <button
          key={id}
          id={'tab-' + id}
          role="tab"
          aria-controls={id + '-space'}
          aria-selected={space === id}
          tabIndex={space === id ? 0 : -1}
          onClick={() => window.dispatchEvent(new CustomEvent('space-switch', { detail: id }))}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            e.preventDefault();
            const other = id === 'about' ? 'works' : 'about';
            document.getElementById('tab-' + other)?.focus();
            window.dispatchEvent(new CustomEvent('space-switch', { detail: other }));
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
