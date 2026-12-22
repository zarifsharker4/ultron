import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { Avatar, BubbleButton, Spinner } from '../components/Avatar';
import Markdown from '../components/Markdown';
import { getCatalogModel } from '../lib/models';
import { ChatRecord } from '../lib/types';
import { captureScreen, screenSupported } from '../lib/screen';
import { speakText } from '../lib/tts';
import { isNativeApp, openAccessibilitySettings, getScreenSnapshot, accessibilityEnabled, tapText, tapAt, swipe, pressBack, pressHome, typeText, openApp, startWidget, stopWidget, updateWidget, canDrawOverlays, openOverlaySettings } from '../lib/nativeScreen';
import { isSensitiveAction } from '../lib/safety';
import ConfirmDialog from '../components/ConfirmDialog';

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
  const [screenOpen, setScreenOpen] = useState(false);
  const [screenText, setScreenText] = useState('');
  const [screenBusy, setScreenBusy] = useState(false);
  const [controlOpen, setControlOpen] = useState(false);
  const [accessEnabled, setAccessEnabled] = useState<boolean | null>(null);
  const [overlayEnabled, setOverlayEnabled] = useState<boolean | null>(null);
  const [widgetRunning, setWidgetRunning] = useState(false);
  const [widgetText, setWidgetText] = useState('Ultron is ready');
  const [tapQuery, setTapQuery] = useState('');
  const [tapX, setTapX] = useState('');
  const [tapY, setTapY] = useState('');
  const [typeValue, setTypeValue] = useState('');
  const [openPackage, setOpenPackage] = useState('');
  const [controlResult, setControlResult] = useState('');
  const [sensitiveOpen, setSensitiveOpen] = useState(false);
  const [pendingSensitiveText, setPendingSensitiveText] = useState('');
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

  const doSend = async (t: string) => {
    setText('');
    await st.sendMessage(t);
    inputRef.current?.focus();
  };

  const send = async () => {
    const t = text.trim();
    if (!t || chatBusy) return;
    if (isSensitiveAction(t)) {
      setPendingSensitiveText(t);
      setSensitiveOpen(true);
      return;
    }
    await doSend(t);
  };

  const confirmSensitiveSend = async () => {
    const t = pendingSensitiveText;
    setSensitiveOpen(false);
    setPendingSensitiveText('');
    if (t) await doSend(t);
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

  useEffect(() => {
    if (!controlOpen || !isNativeApp()) return;
    void accessibilityEnabled().then(setAccessEnabled).catch(() => setAccessEnabled(false));
    void canDrawOverlays().then(setOverlayEnabled).catch(() => setOverlayEnabled(false));
  }, [controlOpen]);

  useEffect(() => {
    if (!isNativeApp() || !widgetRunning) return;
    const label = chatBusy ? 'Ultron is thinking...' : 'Ultron is ready';
    void updateWidget(label).catch(() => undefined);
  }, [chatBusy, widgetRunning]);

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
          <button className="btn ghost small" onClick={() => setScreenOpen(true)} title="Screen tools">
            Screen tools
          </button>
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
                        <button className="msg-action" onClick={() => speakText(m.content)} title="Speak this answer">
                          Speak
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

      {screenOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={() => setScreenOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h2>{s.screenToolsTitle}</h2>
            <p className="muted small">{s.screenToolsNote}</p>
            <div className="row-actions">
              {screenSupported() && (
                <button className="btn small primary" onClick={() => { void captureNow(); setScreenOpen(false); }} disabled={chatBusy}>
                  Share screen (browser consent)
                </button>
              )}
              {isNativeApp() && (
                <button className="btn small" disabled={screenBusy} onClick={async () => {
                  setScreenBusy(true);
                  try {
                    const snap = await getScreenSnapshot();
                    setScreenText(snap);
                  } catch (e) {
                    setScreenText((e as Error)?.message || 'Screen read failed.');
                  } finally {
                    setScreenBusy(false);
                  }
                }}>
                  {screenBusy ? 'Reading...' : 'Read current screen'}
                </button>
              )}
              {isNativeApp() && (
                <button className="btn small ghost" onClick={() => void openAccessibilitySettings()}>
                  Open accessibility settings
                </button>
              )}
            </div>
            {isNativeApp() && (
              <p className="muted small">
                Accessibility: {accessEnabled === null ? 'checking...' : accessEnabled ? 'on' : 'off'} · Overlay: {overlayEnabled === null ? 'checking...' : overlayEnabled ? 'on' : 'off'}
              </p>
            )}
            {!isNativeApp() && <p className="muted small">Full screen reading and control are available in the Android app after you grant Accessibility access.</p>}
            {screenText && <pre className="screen-snapshot">{screenText}</pre>}
            {isNativeApp() && (
              <div className="row-actions">
                <button className="btn small" onClick={() => { setScreenOpen(false); setControlOpen(true); }}>Screen control</button>
                <button className="btn small ghost" onClick={() => void openOverlaySettings()}>Overlay permission</button>
              </div>
            )}
            <div className="row-actions">
              <button className="btn small" onClick={() => setScreenOpen(false)}>{s.commonClose}</button>
            </div>
          </div>
        </div>
      )}

      {controlOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={() => setControlOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h2>Screen control</h2>
            <p className="muted small">Android only. Use these controls on the app that is currently on screen.</p>
            <p className="muted small">Accessibility: {accessEnabled ? 'on' : 'off'} · Overlay: {overlayEnabled ? 'on' : 'off'}</p>
            <div className="row-actions">
              <button className="btn small" onClick={() => void openAccessibilitySettings()}>Open accessibility settings</button>
              <button className="btn small ghost" onClick={() => void openOverlaySettings()}>Overlay permission</button>
            </div>
            <label className="field"><span>Text to tap</span><input value={tapQuery} onChange={(e) => setTapQuery(e.target.value)} autoComplete="off" /></label>
            <div className="row-actions">
              <button className="btn small primary" onClick={async () => { setControlResult((await tapText(tapQuery)) ? 'Tapped text.' : 'Text not found.'); }}>Tap text</button>
              <button className="btn small" onClick={async () => { setControlResult(await getScreenSnapshot().then(() => 'Read screen.')); }}>Read screen</button>
            </div>
            <div className="field-row">
              <label className="field"><span>X</span><input value={tapX} onChange={(e) => setTapX(e.target.value)} autoComplete="off" /></label>
              <label className="field"><span>Y</span><input value={tapY} onChange={(e) => setTapY(e.target.value)} autoComplete="off" /></label>
            </div>
            <div className="row-actions">
              <button className="btn small" onClick={async () => { const x = parseInt(tapX, 10) || 0; const y = parseInt(tapY, 10) || 0; setControlResult((await tapAt(x, y)) ? 'Tapped.' : 'Tap failed.'); }}>Tap at X,Y</button>
              <button className="btn small" onClick={async () => { setControlResult((await pressBack()) ? 'Back pressed.' : 'Back failed.'); }}>Back</button>
              <button className="btn small" onClick={async () => { setControlResult((await pressHome()) ? 'Home pressed.' : 'Home failed.'); }}>Home</button>
            </div>
            <label className="field"><span>Type text</span><input value={typeValue} onChange={(e) => setTypeValue(e.target.value)} autoComplete="off" /></label>
            <div className="row-actions">
              <button className="btn small" onClick={async () => { setControlResult((await typeText(typeValue)) ? 'Typed.' : 'Type failed.'); }}>Type</button>
            </div>
            <label className="field"><span>Open app (package)</span><input value={openPackage} onChange={(e) => setOpenPackage(e.target.value)} autoComplete="off" /></label>
            <div className="row-actions">
              <button className="btn small" onClick={async () => { setControlResult((await openApp(openPackage)) ? 'Opened app.' : 'Open failed.'); }}>Open app</button>
              <button className="btn small danger" onClick={async () => { await pressBack(); setControlResult('Stop sent.'); }}>Stop</button>
            </div>
            {controlResult && <p className="muted small">{controlResult}</p>}
            <h3>Floating widget</h3>
            <label className="field"><span>Widget text</span><input value={widgetText} onChange={(e) => setWidgetText(e.target.value)} autoComplete="off" /></label>
            <div className="row-actions">
              <button className="btn small primary" onClick={async () => {
                try { await startWidget(widgetText || 'Ultron is ready'); setWidgetRunning(true); setControlResult('Widget started.'); } catch (e) { setControlResult((e as Error)?.message || 'Widget failed.'); }
              }}>Start widget</button>
              <button className="btn small" onClick={async () => {
                try { await updateWidget(widgetText || 'Ultron is ready'); setControlResult('Widget updated.'); } catch (e) { setControlResult((e as Error)?.message || 'Update failed.'); }
              }} disabled={!widgetRunning}>Update text</button>
              <button className="btn small danger" onClick={async () => {
                try { await stopWidget(); setWidgetRunning(false); setControlResult('Widget stopped.'); } catch (e) { setControlResult((e as Error)?.message || 'Stop failed.'); }
              }} disabled={!widgetRunning}>Stop widget</button>
            </div>
            <p className="muted small">The widget needs the overlay permission. It shows live status while Ultron works.</p>
            <div className="row-actions">
              <button className="btn small" onClick={() => setControlOpen(false)}>{s.commonClose}</button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={sensitiveOpen}
        title="Sensitive action"
        detail="This request may involve passwords, payments, deletion, sending or installation. Do you want Ultron to continue?"
        onConfirm={() => void confirmSensitiveSend()}
        onCancel={() => { setSensitiveOpen(false); setPendingSensitiveText(''); }}
      />

    </div>
  );
}
