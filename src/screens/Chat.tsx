import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { Avatar, BubbleButton, Spinner } from '../components/Avatar';
import Markdown from '../components/Markdown';
import { getCatalogModel } from '../lib/models';
import { ChatRecord } from '../lib/types';
import { captureScreen, screenSupported } from '../lib/screen';

export default function ChatScreen() {
  const st = useStore();
  const { s, chats, activeChat, activeChatId, chatBusy, settings, keys, streamingChatId } = st;
  const [text, setText] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [query, setQuery] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [copied, setCopied] = useState<number | null>(null);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<any>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const activeKey = keys.find((k) => k.id === settings.activeKeyId && k.enabled) ?? keys.find((k) => k.enabled);
  const localModel = settings.useLocal && settings.activeLocalModelId ? getCatalogModel(settings.activeLocalModelId) : undefined;
  const brainLabel = localModel ? `${s.chatLocalBadge} · ${localModel.name}` : activeKey ? `${activeKey.label} · ${activeKey.model}` : s.chatNoBrain;

  const messages = activeChat?.messages ?? [];
  const lastLen = messages.length ? messages[messages.length - 1].content.length : 0;

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, lastLen, chatBusy]);

  useEffect(() => {
    if (activeChatId) setShowHistory(false);
  }, [activeChatId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter((c) => c.title.toLowerCase().includes(q) || c.messages.some((m) => m.content.toLowerCase().includes(q)));
  }, [chats, query]);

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

  const copyMsg = async (content: string, i: number) => {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(content);
      else {
        const ta = document.createElement('textarea');
        ta.value = content;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      setCopied(i);
      st.toast(s.commonCopied, 'ok');
      window.setTimeout(() => setCopied((v) => (v === i ? null : v)), 1500);
    } catch {
      st.toast('Copy failed.', 'err');
    }
  };

  const exportNow = () => {
    try {
      const json = st.exportChats();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ultron-chats-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      st.toast(s.chatsExported, 'ok');
    } catch {
      st.toast('Export failed.', 'err');
    }
  };

  const startRename = (c: ChatRecord) => {
    setRenaming(c.id);
    setRenameText(c.title);
    setConfirmDel(null);
  };

  const saveRename = async (id: string) => {
    const t = renameText.trim();
    setRenaming(null);
    if (t) await st.renameChat(id, t);
  };

  const toggleVoice = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      st.toast('Voice input is not available in this browser.', 'err');
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const rec = new SR();
    rec.lang = navigator.language || 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (ev: any) => {
      const t = ev?.results?.[0]?.[0]?.transcript;
      if (t) setText((prev) => (prev ? prev + ' ' + t : t));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      st.toast('Could not start voice input.', 'err');
    }
  };

  const captureNow = async () => {
    if (!screenSupported()) {
      st.toast('Screen sharing is not available in this browser.', 'err');
      return;
    }
    try {
      const cap = await captureScreen();
      await st.sendMessage(`I shared my screen (${cap.width}x${cap.height}). Please ask me what you want to know about it.`);
      st.toast('Screen captured.', 'ok');
    } catch (e) {
      st.toast((e as Error)?.message || 'Screen capture failed.', 'err');
    }
  };

  const historyPane = (
    <div className="history-list">
      <div className="history-head">
        <button className="btn primary small" onClick={() => st.addChat()}>
          + {s.chatNew}
        </button>
        <button className="btn ghost small" onClick={exportNow} title={s.chatsExportNote}>
          {s.chatsExport}
        </button>
      </div>
      <input className="history-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={s.chatSearch} aria-label={s.chatSearch} autoComplete="off" />
      {chats.length === 0 && <p className="muted small history-empty">{s.chatNoHistory}</p>}
      {chats.length > 0 && filtered.length === 0 && <p className="muted small history-empty">{s.chatNoMatch}</p>}
      {filtered.map((c) => (
        <div key={c.id} className={`history-row ${c.id === activeChatId ? 'active' : ''}`}>
          {renaming === c.id ? (
            <form
              className="history-rename"
              onSubmit={(e) => {
                e.preventDefault();
                void saveRename(c.id);
              }}
            >
              <input value={renameText} onChange={(e) => setRenameText(e.target.value)} maxLength={60} autoFocus aria-label={s.chatRenameLabel} />
              <button className="btn small primary" type="submit">
                {s.commonSave}
              </button>
              <button className="btn small ghost" type="button" onClick={() => setRenaming(null)}>
                {s.commonCancel}
              </button>
            </form>
          ) : (
            <>
              <button className="history-item" onClick={() => st.setActiveChatId(c.id)}>
                <span className="history-title">{c.title || s.chatNew}</span>
                <span className="muted small">
                  {new Date(c.updatedAt).toLocaleDateString()} · {c.messages.length} msg
                </span>
              </button>
              <div className="history-tools">
                <button className="icon-btn" title={s.chatRename} aria-label={s.chatRename} onClick={() => startRename(c)}>
                  ✎
                </button>
                {confirmDel === c.id ? (
                  <>
                    <button
                      className="icon-btn danger"
                      title={s.chatDelete}
                      aria-label={s.chatDeleteConfirm}
                      onClick={async () => {
                        setConfirmDel(null);
                        await st.deleteChat(c.id);
                        st.toast(s.chatDeleted, 'ok');
                      }}
                    >
                      ✓
                    </button>
                    <button className="icon-btn" title={s.commonCancel} aria-label={s.commonCancel} onClick={() => setConfirmDel(null)}>
                      ✕
                    </button>
                  </>
                ) : (
                  <button className="icon-btn danger" title={s.chatDelete} aria-label={s.chatDelete} onClick={() => setConfirmDel(c.id)}>
                    ×
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      ))}
    </div>
  );

  const hasUser = messages.some((m) => m.role === 'user');

  return (
    <div className={`screen chat-screen ${showHistory ? 'show-history' : ''}`}>
      <aside className="chat-history card">{historyPane}</aside>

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
          {screenSupported() && (
            <button className="btn ghost small" onClick={() => void captureNow()} disabled={chatBusy} title="Share screen (browser consent)">
              Screen
            </button>
          )}
          {!chatBusy && hasUser && (
            <button className="btn ghost small" onClick={() => st.regenerate()} title={s.chatRegenerate}>
              {s.chatRegenerate}
            </button>
          )}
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
                <button className="chip clickable" onClick={() => st.sendMessage('Explain what you can do in 3 short lines.')}>
                  Capabilities
                </button>
              </div>
            </div>
          )}
          {messages.map((m, i) => {
            const isLast = i === messages.length - 1;
            const streaming = !!m.streaming;
            return (
              <div key={i} className={`msg ${m.role} ${m.error ? 'error' : ''} ${streaming ? 'streaming' : ''}`}>
                <div className="msg-avatar">{m.role === 'assistant' ? <Avatar dataUrl={settings.avatarDataUrl} size={30} spin={streaming} /> : <span className="you-badge">{s.commonYou.slice(0, 1)}</span>}</div>
                <div className="msg-body">
                  <div className="msg-meta">
                    <strong>{m.role === 'assistant' ? s.appName : s.commonYou}</strong>
                    <span className="muted small">{new Date(m.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    {streaming && <span className="muted small live-tag">{s.chatStreaming}</span>}
                    {!streaming && m.via && <span className="muted small via-tag">{m.via}</span>}
                  </div>
                  <div className="msg-text">
                    {m.role === 'assistant' ? (
                      m.content ? (
                        <>
                          <Markdown text={m.content} />
                          {streaming && <span className="stream-cursor" aria-hidden="true" />}
                        </>
                      ) : (
                        <span className="msg-wait">
                          <Spinner size={16} /> <span className="muted small">{s.chatThinking}</span>
                        </span>
                      )
                    ) : (
                      m.content
                    )}
                  </div>
                  {!isLast || !streaming ? (
                    m.role === 'assistant' && m.content ? (
                      <div className="msg-actions">
                        <button className="msg-action" onClick={() => copyMsg(m.content, i)}>
                          {copied === i ? s.commonCopied : s.chatCopy}
                        </button>
                      </div>
                    ) : null
                  ) : null}
                </div>
              </div>
            );
          })}
          {chatBusy && streamingChatId !== activeChatId && (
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
          <button className="btn ghost small" onClick={toggleVoice} disabled={chatBusy} title="Voice input" aria-label="Voice input">
            {listening ? 'Stop' : 'Mic'}
          </button>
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
