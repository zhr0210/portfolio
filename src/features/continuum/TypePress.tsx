import { useState, useEffect } from 'react';
import { archiveItems } from '../../data/profile.js';
import { Scrubber } from './Controls';
import { sonic, berlin } from './imprints';
import { useStudy } from './surface';
import './type.css';

function Print({ id, reduced }: { id: number; reduced: boolean }) {
  const item = archiveItems[id];
  const [amount, set] = useState(id ? 0.46 : 0.51);
  const [running, run] = useState(!reduced);
  useEffect(() => run(!reduced), [reduced]);
  const canvas = useStudy(id === 0 ? sonic : berlin, amount, running);
  const [note, expand] = useState(false);
  const instruction = id ? '拖动布面，改变褶皱' : '拖动画面，改变频率';
  return (
    <figure className={'type-print print-' + item.id} data-flow>
      <Scrubber className="print-bed" label={instruction} value={amount} onChange={set}>
        <canvas ref={canvas} aria-hidden />
        <span className="print-prompt">{instruction}</span>
      </Scrubber>
      <figcaption>
        <div className="print-id">
          <button className="print-title" aria-expanded={note} onClick={() => expand(!note)}>
            <span>{item.title}</span>
            <span>{note ? '−' : '＋'}</span>
          </button>
          <div className="j-meta">
            {item.tag} &nbsp; / &nbsp; {item.year}
          </div>
        </div>
        <button
          className="toggle-print"
          aria-label={(running ? '暂停' : '播放') + item.title}
          aria-pressed={running}
          onClick={() => run(!running)}
        >
          {running ? '暂停' : '播放'} <i />
        </button>
      </figcaption>
      {note && (
        <p className="print-note">
          {id
            ? '字被布的褶皱折断之后，还能认出 Berlin 吗？我把字母撑到边缘，让粗细、折痕和阴影一起决定标志的轮廓。'
            : '我把频率映射为一圈线的扭转角度。试着在一个位置停下，看看线从哪里开始粘成面，中心的字又会在什么时候消失。'}
        </p>
      )}
    </figure>
  );
}
export function TypePress({ reduced }: { reduced: boolean }) {
  return (
    <section id="scene-archive" className="type-press" data-flow aria-label="实践档案，动态海报">
      <div className="type-intro">
        <div className="j-meta sheet-label">03 &nbsp; / &nbsp; Type in motion</div>
        <h2>
          让字<span>离开</span>纸面。
        </h2>
        <p>把振动和重力交给字形。左右拖动海报，可以改变它们的形态。</p>
      </div>
      <div className="type-pair">
        <Print id={0} reduced={reduced} />
        <Print id={1} reduced={reduced} />
      </div>
    </section>
  );
}
