import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { Avatar, BubbleButton, Spinner } from '../components/Avatar';
import { getCatalogModel } from '../lib/models';

export default function ChatScreen() {
  const st = useStore();
  const { s, chats, activeChat, activeChatId, chatBusy, settings, keys } = st;
  const [text, setText] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const activeKey = keys.find((k) => k.id === settings.activeKeyId && k.enabled) ?? keys.find((k) => k.enabled);
  const localModel = settings.useLocal && settings.activeLocalModelId ? getCatalogModel(settings.activeLocalModelId) : undefined;
  const brainLabel = localModel ? `${s.chatLocalBadge} · ${localModel.name}` : activeKey ? `${activeKey.label} · ${activeKey.model}` : 'No brain yet';

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [activeChat?.messages.length, chatBusy]);

  useEffect(() => {
    if (activeChatId) setShowHistory(false);
  }, [activeChatId]);

  const messages = activeChat?.messages ?? [];

  const send = async () => {
    const t = text.trim();
    if (!t || chatBusy) return;
    setText('');
    await st.sendMessage(t);
    inputRef.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  };

  const history = useMemo(
    () => (
      <div className="history-list">
        <button className="btn primary small" onClick={() => st.addChat()}>
          + {s.chatNew}
        </button>
        {chats.length === 0 && <p className="muted small">{s.chatNoHistory}</p>}
        {chats.map((c) => (
          <button key={c.id} className={`history-item ${c.id === activeChatId ? 'active' : ''}`} onClick={() => st.setActiveChatId(c.id)}>
            <span className="history-title">{c.title || s.chatNew}</span>
            <span className="muted small">{new Date(c.updatedAt).toLocaleDateString()}</span>
          </button>
        ))}
      </div>
    ),
    [chats, activeChatId, s, st],
  );

  return (
    <div className={`screen chat-screen ${showHistory ? 'show-history' : ''}`}>
      <aside className="chat-history card">{history}</aside>

      <section className="chat-pane card">
        <div className="chat-toolbar">
          <button className="btn ghost small only-phone" onClick={() => setShowHistory((v) => !v)}>
            {showHistory ? s.commonClose : s.chatHistory}
          </button>
          <span className="chip" title={s.modelsActive}>
            <span className="status-dot" data-on={!!localModel || !!activeKey} />
            {brainLabel}
          </span>
          <div className="spacer" />
          {messages.length > 0 && (
            <button className="btn ghost small" onClick={() => st.clearChat()} disabled={chatBusy}>
              {s.chatClear}
            </button>
          )}
          <button className="btn ghost small only-phone" onClick={() => st.addChat()} disabled={chatBusy}>
            + {s.chatNew}
          </button>
        </div>

        <div className="messages" ref={listRef}>
          {messages.length === 0 && (
            <div className="empty-chat">
              <Avatar dataUrl={settings.avatarDataUrl} size={72} />
              <h2>{s.chatEmptyTitle}</h2>
              <p className="muted">{s.chatEmptyBody}</p>
              <div className="suggest">
                <button className="chip clickable" onClick={() => st.sendMessage('/help')}>
                  /help
                </button>
                <button className="chip clickable" onClick={() => st.sendMessage('Hello ' + s.appName + ', what can you do?')}>
                  Hello {s.appName}
                </button>
                <button className="chip clickable" onClick={() => st.sendMessage('/time')}>
                  /time
                </button>
              </div>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`msg ${m.role} ${m.error ? 'error' : ''}`}>
              <div className="msg-avatar">{m.role === 'assistant' ? <Avatar dataUrl={settings.avatarDataUrl} size={30} /> : <span className="you-badge">{s.commonYou.slice(0, 1)}</span>}</div>
              <div className="msg-body">
                <div className="msg-meta">
                  <strong>{m.role === 'assistant' ? s.appName : s.commonYou}</strong>
                  <span className="muted small">{new Date(m.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  {m.via && <span className="muted small">{m.via.startsWith('local:') ? m.via : m.via}</span>}
                </div>
                <div className="msg-text">{m.content}</div>
              </div>
            </div>
          ))}
          {chatBusy && (
            <div className="msg assistant typing">
              <div className="msg-avatar">
                <Avatar dataUrl={settings.avatarDataUrl} size={30} spin />
              </div>
              <div className="msg-body">
                <div className="msg-meta">
                  <strong>{s.appName}</strong>
                  <span className="muted small">{s.chatThinking}</span>
                </div>
                <div className="msg-text">
                  <Spinner size={18} />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="composer">
          <textarea
            id="composer"
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={s.chatPlaceholder}
            rows={1}
            aria-label={s.chatPlaceholder}
            disabled={chatBusy}
          />
          {chatBusy ? (
            <BubbleButton busy label={s.chatStop} onClick={() => st.stop()}>
              <span className="stop-square" />
            </BubbleButton>
          ) : (
            <BubbleButton label={s.chatSend} onClick={send} disabled={!text.trim()} className="send-btn">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 19V5M6 11l6-6 6 6" />
              </svg>
            </BubbleButton>
          )}
        </div>
      </section>
    </div>
  );
}
