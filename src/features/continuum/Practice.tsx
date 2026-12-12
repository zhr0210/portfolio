import { useId, useState } from 'react';
import { archiveItems } from '../../data/profile.js';
import Icon from '../../components/Icon.jsx';
import { num, Scrubber } from './Controls';
import './practice.css';

const records = [
  '把重音分给字重，把停顿分给字距。试着拉大振幅，看看从哪一刻起，字开始像声音，又从哪一刻起，字变得难读。',
  '同一套识别，要经得起海报和窄幅票券两种裁切。我把字沿网格切开再错位，保留能认出 Berlin 的最少笔画。',
];
function Sonic({ amount }: { amount: number }) {
  const amplitude = amount * 142 + 23;
  const lines = Array.from({ length: 48 }, (_, i) => {
    const points = Array.from({ length: 113 }, (_, j) => {
      const x = j / 112;
      const t = x * 8 + i * 0.039 + amount * 2;
      const wave =
        amplitude * Math.sin(t) * Math.sin(2 * t + 0.75) * Math.pow(Math.sin(Math.PI * x), 0.8);
      return (j ? 'L' : 'M') + (x * 640).toFixed(1) + ' ' + (351 + 1.94 * i + wave).toFixed(1);
    });
    return <path key={i} d={points.join('')} strokeOpacity={0.35 + i * 0.012} />;
  });
  return (
    <svg viewBox="0 0 640 540" aria-hidden className="sonic-study">
      <text x="29" y="37">
        STUDY 01　／　SONIC TYPOGRAPHY
      </text>
      <text x="612" y="37" textAnchor="end">
        2023
      </text>
      <g fill="none" stroke="currentColor" strokeWidth=".95">
        {lines}
      </g>
      <g className="sonic-letters">
        {Array.from('SOUND').map((letter, i) => {
          const peak = Math.sin(amount * 5 + i * 0.79);
          return (
            <text
              key={letter}
              x={0}
              y={0}
              transform={
                'translate(' +
                (28 + i * 116) +
                ' 218) scale(.96 ' +
                (1 + peak * amount * 0.44) +
                ')'
              }
            >
              {letter}
            </text>
          );
        })}
      </g>
      <text x="34" y="271" className="sonic-script">
        in motion.
      </text>
      <text x="28" y="514">
        AMP　{Math.round(amount * 100)}%
      </text>
      <text x="611" y="514" textAnchor="end">
        KILIAN　ZHOU
      </text>
    </svg>
  );
}

function Berlin({ amount }: { amount: number }) {
  const id = useId();
  return (
    <svg viewBox="0 0 640 540" aria-hidden className="identity-study">
      <defs>
        <g id={id} className="berlin-type">
          <text x="17" y="200" textLength="602" lengthAdjust="spacingAndGlyphs">
            BERLIN
          </text>
          <text x="17" y="337" textLength="602" lengthAdjust="spacingAndGlyphs">
            FASHION
          </text>
          <text x="17" y="474" textLength="602" lengthAdjust="spacingAndGlyphs">
            WEEK
          </text>
        </g>
      </defs>
      {Array.from({ length: 16 }, (_, i) => (
        <svg
          key={i}
          x={i * 40}
          width="40"
          height="540"
          viewBox={i * 40 + ' 0 40 540'}
          overflow="hidden"
        >
          <use href={'#' + id} y={Math.sin(i * 0.87) * amount * 53} />
        </svg>
      ))}
      <text x="22" y="34">
        02　／　B.F.W.
      </text>
      <text x="618" y="34" textAnchor="end">
        2022
      </text>
      <text x="23" y="521">
        IDENTITY　SYSTEM
      </text>
      <text x="618" y="521" textAnchor="end">
        16　COLUMNS
      </text>
    </svg>
  );
}

export function Practice({ local, reduced }: { local: number; reduced: boolean }) {
  const [record, choose] = useState(0);
  const [input, setInput] = useState<number | null>(null);
  const amount = input ?? (reduced ? 0.55 : 0.22 + local * 0.67);
  return (
    <div className="ct-layout practice">
      <div className="ct-copy">
        <span className="ct-eyebrow">03 / Practice</span>
        <h2>
          字，也有
          <br />
          自己的节拍。
        </h2>
        <div className="record-options">
          {archiveItems.map((item, i) => (
            <button
              key={item.id}
              aria-pressed={record === i}
              onClick={() => {
                choose(i);
                setInput(null);
              }}
            >
              <small>{item.year}</small>
              <span>{item.title}</span>
              <Icon name="plus" size={18} />
            </button>
          ))}
        </div>
        <p aria-live="polite">{records[record]}</p>
      </div>
      <div className="study-bench">
        <Scrubber
          label={record ? '拖动调整字形错位' : '拖动改变声波振幅'}
          className="study-print"
          value={amount}
          onChange={setInput}
        >
          {record ? <Berlin amount={amount} /> : <Sonic amount={amount} />}
        </Scrubber>
        <div className="study-caption">
          <span>↔ 拖动改变{record ? '错位' : '振幅'}</span>
          <span>交互习作　/　{num(Math.round(amount * 100))}</span>
        </div>
      </div>
    </div>
  );
}
