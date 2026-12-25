import { useCallback, useEffect, useRef, useState } from 'react';
import silence from '../assets/10-seconds-of-silence.mp3';
import { App, clientName, type DialogState, type Toast } from '../app';
import { config, setAuth, Theme } from '../config';
import { L, setLang } from '../i18n';
import { updateMediaSession } from '../mediasession';
import { SnapControl, Snapcast } from '../snapcontrol';
import { SnapStream } from '../snapstream';
import { Card, Icon } from './Controls';
import Devices from './Devices';
import Dialogs from './Dialogs';
import Login from './Login';
import Rooms from './Rooms';
import Settings from './Settings';

type View = 'rooms' | 'devices' | 'settings';
type Connection = { state: 'connecting' | 'connected' | 'lost' } | { state: 'login', failed: boolean };

const UNDO_MS = 6000;

const userName = (auth: string) => new TextDecoder().decode(Uint8Array.from(atob(auth), char => char.charCodeAt(0))).split(':')[0];

/// Resolve the theme here, the style sheet only knows light and dark
function useTheme(theme: Theme) {
  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === Theme.Dark || (theme === Theme.System && query.matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#0c1314' : '#ffffff');
    };
    apply();
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, [theme]);
}

// one connection and one player for the whole page
const control = new SnapControl();
const audio = new Audio();

export default function SnapWeb() {
  const [server, setServer] = useState(() => new Snapcast.Server());
  const [, setUpdate] = useState(0);
  const [connection, setConnection] = useState<Connection>({ state: 'connecting' });
  const [auth, setAuthState] = useState(config.auth);
  const [serverUrl, setServerUrl] = useState(config.baseUrl);
  const [theme, setTheme] = useState(config.theme);
  const [showOffline, setShowOffline] = useState(config.showOffline);
  const [autoPlay, setAutoPlay] = useState(config.autoPlay);
  const [lang, setLanguage] = useState(config.lang);
  const [view, setView] = useState<View>('rooms');
  const [dialog, setDialog] = useState<DialogState>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [isPlaying, setIsPlaying] = useState(false);
  const streamRef = useRef<SnapStream | null>(null);
  // the user wants to listen, also after the connection was lost for a while
  const wantPlay = useRef(config.autoPlay || window.location.hash.includes('autoplay'));
  const startRef = useRef(() => {});
  const pendingDelete = useRef<{ id: string, timer: ReturnType<typeof setTimeout> } | null>(null);
  useTheme(theme);

  const refresh = useCallback(() => setUpdate(n => n + 1), []);
  const connected = connection.state === 'connected';

  const stopListening = useCallback(() => {
    streamRef.current?.stop();
    streamRef.current = null;
    audio.pause();
    setIsPlaying(false);
  }, []);

  const startListening = useCallback(() => {
    wantPlay.current = true;
    audio.src = silence;
    audio.loop = true;
    audio.play().then(() => {
      if (!wantPlay.current || streamRef.current)
        return;
      streamRef.current = new SnapStream(serverUrl, auth, error => {
        wantPlay.current = false;
        stopListening();
        setToast({ text: L('Der Server lehnt das Mithören ab: ', 'The server refuses the stream: ') + error });
      });
      setIsPlaying(true);
    }).catch(error => {
      console.warn('Playback failed:', error);
      wantPlay.current = false;
      setToast({ text: L('Der Browser blockiert die automatische Wiedergabe.', 'The browser blocks autoplay.'), action: { label: L('Jetzt starten', 'Start now'), run: () => startRef.current() }, sticky: true });
    });
  }, [auth, serverUrl, stopListening]);

  function toggleListening() {
    if (isPlaying) {
      wantPlay.current = false;
      stopListening();
    } else {
      setToast(null);
      startListening();
    }
  }

  useEffect(() => { startRef.current = startListening; }, [startListening]);

  useEffect(() => {
    control.setHandlers({
      onChange: (_control, newServer) => {
        setServer(newServer);
        refresh();
        if (streamRef.current)
          updateMediaSession(control, audio);
      },
      onConnectionChanged: (_control, isConnected) => {
        setConnection({ state: isConnected ? 'connected' : 'lost' });
        if (!isConnected)
          stopListening();
        else if (wantPlay.current)
          startRef.current();
      },
      onUnauthorized: (_control, failed) => {
        stopListening();
        setAuth(null, false);
        setAuthState(null);
        setConnection({ state: 'login', failed });
      },
      onRequestError: (_control, message) => setToast({ text: L('Der Server hat das abgelehnt: ', 'The server refused that: ') + message }),
    });
  }, [refresh, stopListening]);

  const waitForLogin = connection.state === 'login';
  useEffect(() => {
    if (waitForLogin)
      return;
    control.connect(serverUrl, auth);
    return () => {
      control.disconnect();
    };
  }, [serverUrl, auth, waitForLogin]);

  useEffect(() => {
    if (!toast || toast.sticky)
      return;
    const timer = setTimeout(() => setToast(null), toast.action ? UNDO_MS : 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  function finishDelete() {
    const pending = pendingDelete.current;
    if (!pending)
      return;
    clearTimeout(pending.timer);
    pendingDelete.current = null;
    control.deleteClient(pending.id);
    // the server's answer removes the client, only then forget that it is hidden
    setTimeout(() => setHidden(new Set(pendingDelete.current ? [pendingDelete.current.id] : [])), 1000);
  }

  function deleteClient(id: string) {
    const client = server.getClient(id);
    if (!client)
      return;
    finishDelete();
    pendingDelete.current = { id, timer: setTimeout(finishDelete, UNDO_MS) };
    setHidden(new Set([...hidden, id]));
    setToast({
      text: clientName(client) + L(' gelöscht', ' deleted'),
      action: {
        label: L('Rückgängig', 'Undo'), run: () => {
          if (pendingDelete.current?.id !== id)
            return;
          clearTimeout(pendingDelete.current.timer);
          pendingDelete.current = null;
          setHidden(new Set());
        }
      }
    });
  }

  function changeServerUrl(url: string) {
    const newUrl = !url ? (window.location.protocol === 'https:' ? 'wss://' : 'ws://') + window.location.host : /^wss?:\/\//.test(url) ? url : 'ws://' + url;
    config.baseUrl = newUrl.replace(/\/+$/, '');
    if (config.baseUrl !== serverUrl) {
      finishDelete();
      stopListening();
      setServer(new Snapcast.Server());
      setConnection({ state: 'connecting' });
      setServerUrl(config.baseUrl);
    }
    setToast({ text: L('Gespeichert', 'Saved') });
  }

  function login(newAuth: string, stay: boolean) {
    setAuth(newAuth, stay);
    setAuthState(newAuth);
    setConnection({ state: 'connecting' });
  }

  function logout() {
    wantPlay.current = false;
    stopListening();
    control.disconnect();
    setAuth(null, false);
    setAuthState(null);
    setView('rooms');
    setConnection({ state: 'login', failed: false });
  }

  if (connection.state === 'login')
    return <Login key={String(connection.failed)} failed={connection.failed} onLogin={login} />;

  const views: [View, string][] = [['rooms', L('Räume', 'Rooms')], ['devices', L('Geräte', 'Devices')], ['settings', L('Einstellungen', 'Settings')]];
  const status = connected ? L('Verbunden', 'Connected') : connection.state === 'lost' ? L('Nicht verbunden', 'Not connected') : L('Verbindung wird aufgebaut …', 'Connecting …');
  const changeShowOffline = (show: boolean) => { config.showOffline = show; setShowOffline(show); };

  let content;
  if (view === 'settings')
    content = <Settings key={serverUrl} status={status} serverUrl={serverUrl} onServerUrl={changeServerUrl} theme={theme} onTheme={value => { config.theme = value; setTheme(value); }}
      showOffline={showOffline} onShowOffline={changeShowOffline} autoPlay={autoPlay} onAutoPlay={value => { config.autoPlay = value; setAutoPlay(value); }}
      user={auth && userName(auth)} onLogout={logout} />;
  else if (connection.state === 'connecting')
    content = <p className="dim" role="status">{status}</p>;
  else if (connection.state === 'lost')
    content = (
      <Card title={L('Keine Verbindung zum Snapserver', 'No connection to the snapserver')} info={serverUrl}>
        <p>{L('Neuer Versuch läuft automatisch. Läuft der Server, und stimmt die Adresse?', 'Trying again automatically. Is the server running, and is the address right?')}</p>
        <div className="row"><button type="button" onClick={() => setView('settings')}>{L('Adresse ändern', 'Change address')}</button></div>
      </Card>);
  else
    content = view === 'rooms' ? <Rooms /> : <Devices onShowOffline={changeShowOffline} />;

  return (
    <App value={{ control, server, showOffline, hidden, refresh, openDialog: setDialog, deleteClient }}>
      <div className="app">
        <nav aria-label={L('Bereiche', 'Sections')}>
          <span className="name">Snapweb</span>
          {views.map(([id, label]) =>
            <button type="button" key={id} aria-current={view === id ? 'page' : undefined} onClick={() => { setView(id); window.scrollTo(0, 0); }}><Icon name={id} />{label}</button>)}
        </nav>
        <div>
          <header>
            <button type="button" className="listen" aria-pressed={isPlaying} disabled={!connected} onClick={toggleListening}><Icon name="listen" />{isPlaying ? L('Mithören beenden', 'Stop listening') : L('Hier mithören', 'Listen here')}</button>
            <button type="button" aria-label={L('Switch to English', 'Auf Deutsch umstellen')} onClick={() => { const next = lang === 'de' ? 'en' : 'de'; setLang(next); setLanguage(next); }}>{L('EN', 'DE')}</button>
          </header>
          <main>{content}</main>
        </div>
      </div>
      {connected && <Dialogs dialog={dialog} />}
      <div id="toast" role="status">{toast && <>{toast.text}{toast.action && <button type="button" onClick={() => { const { run } = toast.action!; setToast(null); run(); }}>{toast.action.label}</button>}</>}</div>
    </App>
  );
}
