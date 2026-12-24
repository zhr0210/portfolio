import { useState } from 'react';
import { createPortal } from 'react-dom';
import { copyText, downloadText } from '../lib/ui.js';
import { asset } from '../lib/assets.js';
import { useModal } from '../lib/useModal';
import { archiveItems, NOTES as notes, profile } from '../data/profile.js';
import Icon from './Icon.jsx';

const about = profile as typeof profile & { email: string; resumeUrl: string };
const NOTES: Record<string, string> = notes;

/** 邀约写成一封信，空格就是表单。整页从句号那颗光里张开。 */
export function ContactDialog({
  onClose,
  from,
}: {
  onClose: () => void;
  from: { x: number; y: number; r: number } | null;
}) {
  const { ref, close, leaving } = useModal(onClose, 420);
  const [name, setName] = useState(''),
    [email, setEmail] = useState(''),
    [kind, setKind] = useState(about.skills[0]),
    [idea, setIdea] = useState(''),
    [status, setStatus] = useState<'' | 'copied' | 'manual'>('');
  const letter = [
    `${about.name}，你好！`,
    name.trim() && `我是${name.trim()}。`,
    `想和你聊聊「${kind}」方面的合作。`,
    idea.trim(),
    email.trim() && `可以回信到 ${email.trim()}。`,
  ]
    .filter(Boolean)
    .join('\n');
  const edit = (set: (v: string) => void) => (e: { target: { value: string } }) => {
    set(e.target.value);
    setStatus('');
  };
  const full = [name, idea, email].filter((v) => v.trim()).length;
  return createPortal(
    <dialog
      ref={ref}
      className={'letter' + (leaving ? ' is-leaving' : '')}
      aria-labelledby="letter-title"
      style={
        from
          ? ({
              '--fx': from.x + 'px',
              '--fy': from.y + 'px',
              '--fr': from.r + 'px',
            } as React.CSSProperties)
          : undefined
      }
    >
      <button className="sheet-close" aria-label="关闭邀约" onClick={close}>
        <Icon name="close" size={26} />
      </button>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setStatus((await copyText(letter)) ? 'copied' : 'manual');
        }}
      >
        <h1 id="letter-title">{about.name}，你好！</h1>
        <p>
          我是
          <span className="keep">
            <input
              aria-label="你的称呼"
              autoComplete="name"
              data-autofocus
              placeholder="你的称呼"
              value={name}
              onChange={edit(setName)}
            />
            ，
          </span>
          想和你聊聊
          <select aria-label="合作方向" value={kind} onChange={edit(setKind)}>
            {[...about.skills, '其他创意合作'].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          方面的合作。
        </p>
        <p>
          <textarea
            aria-label="你的想法"
            rows={2}
            placeholder="希望谁看到？想让他们记住什么？"
            value={idea}
            onChange={edit(setIdea)}
          />
        </p>
        <p>
          可以回信到
          <span className="keep">
            <input
              className="is-wide"
              aria-label="回复邮箱"
              type="email"
              autoComplete="email"
              placeholder="你的邮箱"
              value={email}
              onChange={edit(setEmail)}
            />
            。
          </span>
        </p>
        <footer>
          <button
            className="send"
            type="submit"
            style={{ '--full': [0.22, 0.48, 0.74, 1][full] } as React.CSSProperties}
          >
            <span>
              复制这封
              <br />
              邀约
            </span>
          </button>
          {about.email && (
            <a
              href={`mailto:${about.email}?subject=${encodeURIComponent('合作邀约 · ' + kind)}&body=${encodeURIComponent(letter)}`}
            >
              打开邮件草稿
            </a>
          )}
          <span role="status">
            {status === 'copied'
              ? '已复制，可以粘贴到邮件或聊天里。'
              : status === 'manual'
                ? '浏览器没有允许复制，请手动选中下面的文字。'
                : '内容只留在这个页面，不会发送或保存。'}
          </span>
        </footer>
        {status === 'manual' && (
          <textarea
            className="letter-copy"
            aria-label="邀约全文"
            readOnly
            rows={5}
            value={letter}
            onFocus={(e) => e.target.select()}
          />
        )}
      </form>
    </dialog>,
    document.body,
  );
}

/** 四项能力，四个光位：在人像上的落点与范围。 */
const LIGHTS = [
  ['46%', '58%', '30%'],
  ['40%', '27%', '19%'],
  ['64%', '30%', '24%'],
  ['30%', '12%', '30%'],
];
export function ResumeDialog({ onClose }: { onClose: () => void }) {
  const { ref, close, leaving } = useModal(onClose);
  const [lit, setLit] = useState(-1);
  const at = LIGHTS[lit];
  const summary = [
    about.name,
    about.title,
    '',
    '能力方向',
    ...about.skills.map((s) => `${s}：${NOTES[s]}`),
    '',
    '早期项目',
    ...archiveItems.map((v) => `${v.year} ${v.title}：${v.context}`),
    '',
  ].join('\n');
  return createPortal(
    <dialog
      ref={ref}
      className={'dossier' + (leaving ? ' is-leaving' : '')}
      aria-labelledby="dossier-title"
    >
      <button className="sheet-close" aria-label="关闭能力档案" onClick={close}>
        <Icon name="close" size={26} />
      </button>
      <div
        className="dossier-face"
        style={at && ({ '--lx': at[0], '--ly': at[1], '--lr': at[2] } as React.CSSProperties)}
      >
        <img src={asset('/images/optimized/portrait-light.webp')} alt="" draggable={false} />
      </div>
      <div className="dossier-body">
        <div>
          <h1 id="dossier-title">{about.name}</h1>
          <p>{about.title}</p>
        </div>
        <ul className="skills" onPointerLeave={() => setLit(-1)}>
          {about.skills.map((s, i) => (
            <li key={s} data-on={lit === i || undefined} onPointerEnter={() => setLit(i)}>
              <b>{s}</b>
              <span>{NOTES[s]}</span>
            </li>
          ))}
        </ul>
        <ul className="early" aria-label="早期项目">
          {archiveItems.map((v) => (
            <li key={v.id}>
              <img src={asset(v.image)} alt="" draggable={false} />
              <div>
                <b>
                  {v.year}　{v.title}
                </b>
                <span>{v.context}</span>
              </div>
            </li>
          ))}
        </ul>
        <footer>
          <button
            className="act"
            data-autofocus
            onClick={() => downloadText('Kilian_Zhou_Profile.txt', summary)}
          >
            <i /> 导出能力摘要
          </button>
          {about.resumeUrl && (
            <a className="quiet" href={about.resumeUrl} download>
              下载完整简历
            </a>
          )}
        </footer>
      </div>
    </dialog>,
    document.body,
  );
}
