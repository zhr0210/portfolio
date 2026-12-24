import React from 'react';
import Nav from './components/Nav';
import Opening from './components/Opening.jsx';
import Hero from './components/Hero.jsx';
import Panorama from './components/Panorama.jsx';
import Story from './features/round/Story';
import WorkReader from './features/reader/WorkReader';
import { SpaceDock } from './components/SpaceDock';
import { ContactDialog, ResumeDialog } from './components/Dialogs';
import { projects } from './data/projects.js';
import { useSequence } from './hooks/useSequence.js';

function App() {
  const [reduced, setReduced] = React.useState(
    () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [space, setSpace] = React.useState('about'),
    [chapter, setChapter] = React.useState('hero'),
    [view, setView] = React.useState('sphere');
  // 子页面：{ kind, from, work }。from 是触发它的物体在屏幕上的位置。
  const [sheet, setSheet] = React.useState(null);
  const close = React.useCallback(() => setSheet(null), []);
  useSequence({
    reduced,
    onChapter: setChapter,
    onSpace: setSpace,
  });
  React.useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)'),
      fn = (e) => setReduced(e.matches);
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, []);
  return (
    <div
      className={'portfolio-app flow-edition dual-edition' + (reduced ? ' reduce-motion' : '')}
      data-space={space}
    >
      <Nav active={chapter} space={space} view={view} />
      <main
        id="about-space"
        role="tabpanel"
        aria-labelledby="tab-about"
        className="realm about-realm"
        inert={space !== 'about'}
        aria-hidden={space !== 'about'}
      >
        <div id="about-hero-run" className="about-hero-run">
          <div className="camera-gate">
            <canvas className="light-stage" aria-hidden />
            <div id="global-canvas" className="global-canvas about-hero-stage">
              <div id="world-typography" className="world-typography" aria-hidden>
                <div className="world-line world-line-top">
                  <span>
                    {'EDITORIAL VANGUARD · VISUAL DESIGN · EDITORIAL VANGUARD · VISUAL DESIGN · '}
                  </span>
                </div>
                <div className="world-line world-line-bottom">
                  <span>{'DIGITAL ARCHIVE · PHOTOGRAPHY · DIGITAL ARCHIVE · PHOTOGRAPHY · '}</span>
                </div>
              </div>
              <div id="hero-light-orb" aria-hidden />
              <Hero />
            </div>
            <Story
              space={space}
              reduced={reduced}
              onResume={() => setSheet({ kind: 'resume' })}
              onContact={(from) => setSheet({ kind: 'contact', from })}
              onWork={(work, from) => setSheet({ kind: 'work', work, from })}
            />
          </div>
        </div>
      </main>
      <main
        id="works-space"
        role="tabpanel"
        aria-labelledby="tab-works"
        className="realm works-realm"
        inert={space !== 'works'}
        aria-hidden={space !== 'works'}
      >
        <Panorama active={space === 'works'} reduced={reduced} onView={setView} />
      </main>
      <div className="flow-edge-diffusion" aria-hidden />
      <SpaceDock space={space} />
      <canvas id="space-curtain" className="space-curtain" aria-hidden />
      <Opening reduced={reduced} />
      {sheet?.kind === 'work' && (
        <WorkReader
          work={sheet.work}
          from={sheet.from}
          works={projects}
          reduced={reduced}
          onWork={(work) => setSheet({ kind: 'work', work })}
          onClose={close}
        />
      )}
      {sheet?.kind === 'contact' && <ContactDialog from={sheet.from} onClose={close} />}
      {sheet?.kind === 'resume' && <ResumeDialog onClose={close} />}
    </div>
  );
}
export default App;
