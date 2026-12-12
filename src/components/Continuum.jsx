import React from 'react';
import { watchDocument } from '../features/continuum/documentFlow';
import { Overture, Closing } from '../features/continuum/Overture';
import { EditBench } from '../features/continuum/EditBench';
import { TypePress } from '../features/continuum/TypePress';
import { ArtificialGarden } from '../features/continuum/ArtificialGarden';
import { Editions } from '../features/continuum/Editions';
import '../features/continuum/journal.css';

export default function Continuum({ space, reduced, onResume, onContact }) {
  const root = React.useRef(null);
  const settings = React.useRef({ space, reduced });
  settings.current = { space, reduced };
  React.useLayoutEffect(() => watchDocument(root.current, settings), []);
  React.useLayoutEffect(() => {
    window.dispatchEvent(new Event('continuum-refresh'));
  }, [space, reduced]);
  return (
    <div ref={root} className="journal">
      <Overture onResume={onResume} />
      <EditBench active={space === 'about'} reduced={reduced} />
      <TypePress reduced={reduced} />
      <ArtificialGarden reduced={reduced} />
      <Editions reduced={reduced} />
      <Closing onContact={onContact} onResume={onResume} />
    </div>
  );
}
