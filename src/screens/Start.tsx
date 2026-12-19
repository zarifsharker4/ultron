import React from 'react';
import { useStore } from '../lib/store';
import { Avatar, BubbleButton, Spinner } from '../components/Avatar';
import { formatBytes } from '../lib/models';

export default function StartScreen() {
  const st = useStore();
  const { s, settings, keys, device, installed } = st;
  const enabledKeys = keys.filter((k) => k.enabled);
  const activeKey = keys.find((k) => k.id === settings.activeKeyId && k.enabled);
  const modelCount = Object.values(installed).filter((m) => m.downloaded).length;
  const activeModel = settings.useLocal && settings.activeLocalModelId ? settings.activeLocalModelId : null;

  const startChat = async () => {
    if (!st.activeChatId) await st.addChat();
    st.setScreen('chat');
  };

  return (
    <div className="screen start-screen">
      <section className="hero card">
        <div className="hero-avatar">
          <Avatar dataUrl={settings.avatarDataUrl} size={128} />
          <span className="hero-ring" aria-hidden="true" />
        </div>
        <div className="hero-text">
          <h1 className="hero-title">{s.homeGreeting}</h1>
          <p className="hero-sub">{s.homeSub}</p>
          <p className="muted small">{s.tagline}</p>
          <div className="hero-actions">
            <button className="btn primary" onClick={startChat}>
              {s.homeStartChat}
            </button>
            <BubbleButton label={s.homeStartChat} onClick={startChat} className="hero-bubble">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </BubbleButton>
          </div>
        </div>
      </section>

      <section className="status-grid">
        <button className="card status-card" onClick={() => st.setScreen('keys')}>
          <span className="status-dot" data-on={enabledKeys.length > 0} />
          <div>
            <div className="status-title">{s.navKeys}</div>
            <div className="muted small">{activeKey ? `${activeKey.label} · ${activeKey.model}` : enabledKeys.length ? `${enabledKeys.length} key(s) ready` : s.homeNoKey}</div>
          </div>
        </button>
        <button className="card status-card" onClick={() => st.setScreen('models')}>
          <span className="status-dot" data-on={modelCount > 0} />
          <div>
            <div className="status-title">{s.navModels}</div>
            <div className="muted small">{modelCount > 0 ? `${modelCount} model(s) on device${activeModel ? ' · active' : ''}` : s.homeNoModel}</div>
          </div>
        </button>
        <button className="card status-card" onClick={() => st.setScreen('rename')}>
          <span className="status-dot" data-on />
          <div>
            <div className="status-title">{s.navRename}</div>
            <div className="muted small">Current name: {settings.appName}</div>
          </div>
        </button>
        <button className="card status-card" onClick={() => st.setScreen('settings')}>
          <span className="status-dot" data-on />
          <div>
            <div className="status-title">{s.navSettings}</div>
            <div className="muted small">{device.platform} · {formatBytes(device.ramMb * 1024 * 1024)} RAM</div>
          </div>
        </button>
      </section>

      <section className="card quick card">
        <div className="card-head">
          <h2>{s.homeReady}</h2>
          {st.chatBusy && <Spinner size={18} />}
        </div>
        <div className="quick-list">
          <button className="quick-item" onClick={startChat}>
            <strong>{s.chatNew}</strong>
            <span className="muted small">{s.chatEmptyBody}</span>
          </button>
          <button className="quick-item" onClick={() => st.setScreen('keys')}>
            <strong>{s.homeAddKey}</strong>
            <span className="muted small">{s.keysSub}</span>
          </button>
          <button className="quick-item" onClick={() => st.setScreen('models')}>
            <strong>{s.homeLocalModel}</strong>
            <span className="muted small">{s.modelsSub}</span>
          </button>
          <button className="quick-item" onClick={() => st.setScreen('rename')}>
            <strong>{s.navRename}</strong>
            <span className="muted small">{s.renameSub}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
