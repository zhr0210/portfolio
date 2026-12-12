import React from 'react';
import '../features/continuum/take.css';
import { drive, transport } from '../features/continuum/camera';
import { Optics, Track } from '../features/continuum/Optics';
import { ArtificialGarden } from '../features/continuum/ArtificialGarden';
import { Editions } from '../features/continuum/Editions';
import { FilmObject } from '../features/continuum/FilmObject';

export default function Continuum({ space, reduced, onResume, onContact }) {
  const root = React.useRef(null);
  const settings = React.useRef({ space, reduced });
  const [rail] = React.useState(transport);
  settings.current = { space, reduced };
  React.useLayoutEffect(() => drive(root.current, rail, settings), [rail]);
  React.useLayoutEffect(() => {
    window.dispatchEvent(new Event('continuum-refresh'));
  }, [space, reduced]);
  return (
    <div className="take" ref={root}>
      <Optics rail={rail} />
      <FilmObject rail={rail} reduced={reduced} onResume={onResume} />
      <ArtificialGarden rail={rail} />
      <Editions rail={rail} reduced={reduced} onContact={onContact} />
      <Track rail={rail} />
    </div>
  );
}
