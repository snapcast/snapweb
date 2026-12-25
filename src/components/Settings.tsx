import { useState } from 'react';
import { Theme } from '../config';
import { L } from '../i18n';
import { Card, Switch } from './Controls';

const version = import.meta.env.VITE_APP_VERSION + (import.meta.env.VITE_APP_GITREV ? ` (rev ${import.meta.env.VITE_APP_GITREV.substring(0, 8)})` : '');
const example = () => `[authorization]
enabled = true
role = ${L('alle', 'all')}:*
user = ${L('familie:PASSWORT:alle', 'family:PASSWORD:all')}`;

type SettingsProps = {
  status: string;
  serverUrl: string;
  onServerUrl: (_url: string) => void;
  theme: Theme;
  onTheme: (_theme: Theme) => void;
  showOffline: boolean;
  onShowOffline: (_show: boolean) => void;
  autoPlay: boolean;
  onAutoPlay: (_autoPlay: boolean) => void;
  user: string | null;
  onLogout: () => void;
};

export default function Settings(props: SettingsProps) {
  const [url, setUrl] = useState(props.serverUrl);
  const themes: [Theme, string][] = [[Theme.System, 'System'], [Theme.Light, L('Hell', 'Light')], [Theme.Dark, L('Dunkel', 'Dark')]];
  return (
    <>
      <h1>{L('Einstellungen', 'Settings')}</h1>
      <div className="grid">
        <Card title="Snapserver" info={props.status}>
          <form className="card" style={{ padding: 0 }} onSubmit={event => { event.preventDefault(); props.onServerUrl(url.trim()); }}>
            <label className="f"><span>{L('Adresse', 'Address')}</span><input type="text" value={url} spellCheck={false} autoComplete="off" onChange={event => setUrl(event.target.value)} /></label>
            <div className="row"><button className="go">{L('Speichern', 'Save')}</button></div>
          </form>
        </Card>
        <Card title={L('Darstellung', 'Appearance')}>
          <div className="modes">{themes.map(([theme, label]) => <button type="button" key={theme} aria-pressed={props.theme === theme} onClick={() => props.onTheme(theme)}>{label}</button>)}</div>
          <Switch label={L('Offline-Geräte anzeigen', 'Show offline devices')} checked={props.showOffline} onChange={props.onShowOffline} />
        </Card>
        <Card title={L('Mithören', 'Listening')} info={L('Gilt nur für diesen Browser.', 'Applies to this browser only.')}>
          <Switch label={L('Beim Öffnen automatisch starten', 'Start automatically on open')} checked={props.autoPlay} onChange={props.onAutoPlay} />
          <p className="dim">{L('Der Browser muss automatische Wiedergabe für diese Seite erlauben. Sonst erscheint ein Hinweis zum Antippen.', 'Your browser must allow autoplay for this page. Otherwise you get a prompt to tap.')}</p>
        </Card>
        {props.user !== null ?
          <Card title={L('Passwortschutz', 'Password protection')} info={L('Angemeldet als ', 'Signed in as ') + props.user}>
            <div className="row"><button type="button" onClick={props.onLogout}>{L('Abmelden', 'Sign out')}</button></div>
          </Card> :
          <Card title={L('Passwortschutz', 'Password protection')} info={L('Aus. Jeder im Heimnetz kann alles steuern.', 'Off. Everyone on your network can control everything.')}>
            <p>{L('Das Passwort wird im Snapserver eingerichtet, in der Datei snapserver.conf. Danach den Server neu starten.', 'The password is set up in the snapserver, in snapserver.conf. Restart the server afterwards.')}</p>
            <pre>{example()}</pre>
            <p className="big">{L('Achtung: Dann müssen sich auch alle Lautsprecher und Apps anmelden.', 'Careful: all speakers and apps have to sign in, too.')}</p>
            <p>{L('Geräte, die das nicht können, bleiben stumm.', 'Devices that can’t do that stay silent.')}</p>
          </Card>}
        <Card title={L('Über Snapweb', 'About Snapweb')} info={'Version ' + version}>
          <p>© 2020–2025 BadAix, Johannes Pohl {L('und', 'and')} <a href="https://github.com/snapcast/snapweb/graphs/contributors">{L('Mitwirkende', 'contributors')}</a>. {L('Diese Fassung hat eine geänderte Oberfläche.', 'This version has a modified interface.')}</p>
          <p>{L('Lizenz: ', 'License: ')}<a href="https://www.gnu.org/licenses/gpl-3.0.html">GPL-3.0</a>. {L('Original: ', 'Original: ')}<a href="https://github.com/snapcast/snapweb">github.com/snapcast/snapweb</a></p>
          <p><a href="https://www.paypal.me/badaix">{L('Für Snapcast spenden', 'Donate to Snapcast')}</a></p>
        </Card>
      </div>
    </>);
}
