import { useState } from 'react';
import { createPortal } from 'react-dom';
import { copyText, downloadText } from '../lib/ui.js';
import { asset } from '../lib/assets.js';
import { useModal } from '../lib/useModal';
import { profile } from '../data/profile.js';
import Icon from './Icon.jsx';

const about = profile as typeof profile & { email: string; resumeUrl: string };

/** 邀约写成一封信，空格就是表单。 */
export function ContactDialog({ onClose, from }: { onClose: () => void; from: DOMRect | null }) {
  const { ref, close, leaving } = useModal(onClose);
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
  const inset = from
    ? `${from.top}px ${innerWidth - from.right}px ${innerHeight - from.bottom}px ${from.left}px`
    : '50% 0 50% 0';
  return createPortal(
    <dialog
      ref={ref}
      className={'letter' + (leaving ? ' is-leaving' : '')}
      aria-labelledby="letter-title"
      style={{ '--from': inset } as React.CSSProperties}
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
          <button className="solid" type="submit">
            复制这封邀约 <Icon name="copy" size={18} />
          </button>
          {about.email && (
            <a
              className="link"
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

const NOTES: Record<string, string> = {
  品牌与平面设计: '长图、活动视觉、版式系统',
  摄影与摄像: '建筑、空间、餐饮与现场',
  剪辑与专业调色: '叙事节奏、镜头衔接、色彩',
  'AI 创意工作流': '图像习作与影像实验',
};
export function ResumeDialog({ onClose }: { onClose: () => void }) {
  const { ref, close, leaving } = useModal(onClose);
  const summary = `${about.name}\n${about.title}\n\n能力方向\n${about.skills.map((s) => `— ${s}：${NOTES[s] ?? ''}`).join('\n')}\n`;
  return createPortal(
    <dialog
      ref={ref}
      className={'dossier' + (leaving ? ' is-leaving' : '')}
      aria-labelledby="dossier-title"
    >
      <button className="sheet-close" aria-label="关闭能力档案" onClick={close}>
        <Icon name="close" size={26} />
      </button>
      <img src={asset('/images/optimized/portrait-light.webp')} alt="" draggable={false} />
      <div className="dossier-body">
        <h1 id="dossier-title">{about.name}</h1>
        <p>{about.title}</p>
        <ul>
          {about.skills.map((s) => (
            <li key={s}>
              <b>{s}</b>
              <span>{NOTES[s]}</span>
            </li>
          ))}
        </ul>
        <footer>
          <button
            className="solid"
            data-autofocus
            onClick={() => downloadText('Kilian_Zhou_Profile.txt', summary)}
          >
            导出能力摘要 <Icon name="download" size={18} />
          </button>
          {about.resumeUrl && (
            <a className="link" href={about.resumeUrl} download>
              下载完整简历
            </a>
          )}
        </footer>
      </div>
    </dialog>,
    document.body,
  );
}
