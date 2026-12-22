import React, { useEffect } from 'react';
import { StoreProvider, Screen, useStore } from './lib/store';
import { Avatar, Spinner } from './components/Avatar';
import StartScreen from './screens/Start';
import ChatScreen from './screens/Chat';
import KeysScreen from './screens/Keys';
import ModelsScreen from './screens/Models';
import RenameScreen from './screens/Rename';
import SettingsScreen from './screens/Settings';
import SecurityScreen from './screens/Security';
import LockScreen from './screens/Lock';

function Icon({ name }: { name: string }) {
  const common = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (name) {
    case 'start':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      );
    case 'chat':
      return (
        <svg {...common}>
          <path d="M4 5h16v11H8l-4 4z" />
        </svg>
      );
    case 'keys':
      return (
        <svg {...common}>
          <circle cx="8" cy="12" r="4" />
          <path d="M12 12h9M18 12v4M15 12v3" />
        </svg>
      );
    case 'models':
      return (
        <svg {...common}>
          <rect x="6" y="6" width="12" height="12" rx="2" />
          <path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" />
        </svg>
      );
    case 'settings':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1" />
        </svg>
      );
    case 'rename':
      return (
        <svg {...common}>
          <path d="M4 20h4l10-10-4-4L4 16z" />
          <path d="M13 5l4 4" />
        </svg>
      );
    default:
      return null;
  }
}

function Shell() {
  const st = useStore();
  const { s, screen, setScreen, toasts, ready } = st;

  const items: Array<{ id: Screen; icon: string; label: string }> = [
    { id: 'start', icon: 'start', label: s.navStart },
    { id: 'chat', icon: 'chat', label: s.navChat },
    { id: 'keys', icon: 'keys', label: s.navKeys },
    { id: 'models', icon: 'models', label: s.navModels },
    { id: 'settings', icon: 'settings', label: s.navSettings },
  ];
  const sideItems: Array<{ id: Screen; icon: string; label: string }> = [
    items[0],
    items[1],
    items[2],
    items[3],
    { id: 'rename', icon: 'rename', label: s.navRename },
    items[4],
    { id: 'security', icon: 'settings', label: 'Security' },
  ];

  // Desktop keyboard shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.altKey;
      const tag = (e.target as HTMLElement)?.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA';
      if (mod && !e.shiftKey && ['1', '2', '3', '4', '5', '6'].includes(e.key)) {
        e.preventDefault();
        setScreen(sideItems[Number(e.key) - 1].id);
      } else if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        st.setScreen('chat');
        st.addChat();
      } else if (mod && e.key === '/') {
        e.preventDefault();
        setScreen('chat');
        window.setTimeout(() => (document.getElementById('composer') as HTMLTextAreaElement | null)?.focus(), 60);
      } else if (e.key === 'Escape' && st.chatBusy) {
        st.stop();
      } else if (e.key === 'Escape' && typing) {
        (e.target as HTMLElement).blur();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setScreen, sideItems, st]);

  if (!ready) {
    return (
      <div className="splash">
        <Avatar size={72} spin />
        <Spinner size={26} />
        <p>Starting {s.appName}...</p>
      </div>
    );
  }

  if (st.locked) {
    return <LockScreen />;
  }

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Main navigation">
        <div className="brand">
          <Avatar dataUrl={st.settings.avatarDataUrl} size={40} />
          <div>
            <div className="brand-name">{s.appName}</div>
            <div className="brand-sub">private · local</div>
          </div>
        </div>
        <nav className="side-nav">
          {sideItems.map((it, i) => (
            <button key={it.id} className={`nav-btn ${screen === it.id ? 'active' : ''}`} onClick={() => setScreen(it.id)}>
              <Icon name={it.icon} />
              <span>{it.label}</span>
              <kbd>{(i + 1).toString()}</kbd>
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <Avatar dataUrl={st.settings.avatarDataUrl} size={28} />
          <span>
            {st.settings.useLocal && st.settings.activeLocalModelId ? 'Local model active' : st.keys.some((k) => k.enabled) ? 'API key active' : 'Add a key or model'}
          </span>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-brand">
            <Avatar dataUrl={st.settings.avatarDataUrl} size={32} />
            <div>
              <div className="brand-name">{s.appName}</div>
              <div className="brand-sub">{screen === 'chat' ? s.chatTitle : screen === 'keys' ? s.keysTitle : screen === 'models' ? s.modelsTitle : screen === 'rename' ? s.renameTitle : screen === 'settings' ? s.settingsTitle : screen === 'security' ? 'Security Lab' : s.navStart}</div>
            </div>
          </div>
          {screen === 'chat' && (
            <button className="btn ghost small only-desktop" onClick={() => st.addChat()}>
              {s.chatNew} <kbd>Ctrl K</kbd>
            </button>
          )}
        </header>

        <main className="content" id="content">
          {screen === 'start' && <StartScreen />}
          {screen === 'chat' && <ChatScreen />}
          {screen === 'keys' && <KeysScreen />}
          {screen === 'models' && <ModelsScreen />}
          {screen === 'rename' && <RenameScreen />}
          {screen === 'settings' && <SettingsScreen />}
          {screen === 'security' && <SecurityScreen />}
        </main>

        <nav className="bottom-nav" aria-label="Main navigation">
          {items.map((it) => (
            <button key={it.id} className={`nav-btn ${screen === it.id ? 'active' : ''}`} onClick={() => setScreen(it.id)} aria-label={it.label}>
              <Icon name={it.icon} />
              <span>{it.label}</span>
            </button>
          ))}
        </nav>
      </div>

      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`}>
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}
