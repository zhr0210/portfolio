import React from 'react';
import { createPortal } from 'react-dom';
import { useScrollLock, useDialogFocus, downloadText, copyText } from '../lib/ui.js';
import { profile } from '../data/profile.js';
import Icon from './Icon.jsx';
function Dialog({ title, onClose, children, className = '' }) {
  useScrollLock();
  const ref = useDialogFocus(onClose);
  return createPortal(
    <div
      className={'dialog-backdrop'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`dialog-panel ${className}`}
        ref={ref}
        role={'dialog'}
        aria-modal={'true'}
        aria-label={title}
      >
        <div className={'dialog-header'}>
          <span className={'eyebrow'}>{title}</span>
          <button className={'round-button'} aria-label={'关闭对话框'} onClick={onClose}>
            <Icon name={'close'} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
export { Dialog };
function ContactDialog({ onClose, initialType = '品牌与平面设计', initialIdea = '' }) {
  const [name, setName] = React.useState(''),
    [email, setEmail] = React.useState(''),
    [type, setType] = React.useState(initialType),
    [idea, setIdea] = React.useState(initialIdea),
    [status, setStatus] = React.useState('');
  const text = () =>
    [
      profile.name + '，你好！',
      name.trim() && '我是' + name.trim() + '。',
      '想和你聊聊「' + type + '」方面的合作。',
      idea.trim(),
      email.trim() && '欢迎通过 ' + email.trim() + ' 联系我。',
      '期待交流。',
    ]
      .filter(Boolean)
      .join('\n');
  const submit = async (e) => {
    e.preventDefault();
    const copied = await copyText(text());
    setStatus(
      copied ? '邀约已复制，可粘贴到邮件或聊天中。' : '自动复制未获授权。请选中下方文本手动复制。',
    );
  };
  return (
    <Dialog title={'CONTACT / 合作邀约'} onClose={onClose}>
      <h2>
        {'从一个想法'}
        <br />
        <em>{'开始。'}</em>
      </h2>
      <form onChange={() => setStatus('')} onSubmit={submit} className={'contact-form'}>
        <div className={'form-row'}>
          <label>
            {'你的称呼'}
            <input
              autoComplete={'name'}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={'怎么称呼你'}
            />
          </label>
          <label>
            {'回复邮箱'}
            <input
              type={'email'}
              autoComplete={'email'}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={'you@example.com'}
            />
          </label>
        </div>
        <label>
          {'合作方向'}
          <select value={type} onChange={(e) => setType(e.target.value)}>
            {[...profile.skills, '其他创意合作'].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          {'简单说说你的想法'}
          <textarea
            rows={'3'}
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
            placeholder={'希望谁看到？想让他们记住什么？'}
          />
        </label>
        <div className={'form-actions'}>
          <button type={'submit'} className={'primary-button'}>
            {'复制合作邀约 '}
            <Icon name={'copy'} />
          </button>
          {profile.email && (
            <a
              className={'text-button'}
              href={`mailto:${profile.email}?subject=${encodeURIComponent(`作品集合作邀约 · ${type}`)}&body=${encodeURIComponent(text())}`}
            >
              {'打开邮件草稿 '}
              <Icon name={'mail'} />
            </a>
          )}
        </div>
      </form>
      <p className={'content-note'}>
        {profile.email
          ? `收件人：${profile.email}。表单内容仅用于生成你的邮件草稿。`
          : '复制后，可粘贴到邮件或聊天中。填写的内容仅保留在本次对话框中。'}
      </p>
      <p className={'action-status'} aria-live={'polite'}>
        {status}
      </p>
      {status.includes('手动') && (
        <textarea
          className={'copy-fallback'}
          readOnly
          value={text()}
          onFocus={(e) => e.target.select()}
        />
      )}
    </Dialog>
  );
}
export { ContactDialog };
function ResumeDialog({ onClose }) {
  const summary = `${profile.name}\n${profile.title}\n\n能力方向\n${profile.skills.map((s) => '— ' + s).join('\n')}\n\n作品类型\n公众号视觉内容、品牌与平面设计、影像与创意实验。`;
  return (
    <Dialog title={'PROFILE / 个人能力档案'} onClose={onClose}>
      <h2>
        {'KILIAN'}
        <br />
        <em>{'ZHOU.'}</em>
      </h2>
      <p className={'profile-title'}>{profile.title}</p>
      <div className={'profile-skills'}>
        {profile.skills.map((s, i) => (
          <div key={s}>
            <small>
              {'0'}
              {i + 1}
            </small>
            <span>{s}</span>
          </div>
        ))}
      </div>
      <p className={'content-note'}>
        {
          '从一张照片的取景，到一篇长图的停顿，再到一段影像的剪辑，我关心的是人会先看到什么，又会记住什么。'
        }
      </p>
      <div className={'form-actions'}>
        <button
          className={'primary-button'}
          onClick={() => downloadText('Kilian_Zhou_Profile.txt', summary)}
        >
          {'导出能力摘要 '}
          <Icon name={'download'} />
        </button>
        {profile.resumeUrl ? (
          <a className={'text-button'} href={profile.resumeUrl} download>
            {'下载完整简历 '}
            <Icon name={'download'} />
          </a>
        ) : null}
      </div>
    </Dialog>
  );
}
export { ResumeDialog };
