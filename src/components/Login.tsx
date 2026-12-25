import { useState } from 'react';
import { L } from '../i18n';
import { Switch } from './Controls';

/// base64 of the UTF-8 encoded text
const encode = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));

export default function Login({ failed, onLogin }: { failed: boolean, onLogin: (_auth: string, _stay: boolean) => void }) {
  const [user, setUser] = useState('');
  const [password, setPassword] = useState('');
  const [stay, setStay] = useState(false);
  return (
    <div className="login">
      <form onSubmit={event => { event.preventDefault(); onLogin(encode(user.trim() + ':' + password), stay); }}>
        <div><h1>{L('Anmelden', 'Sign in')}</h1><p className="dim">Snapweb</p></div>
        <label className="f"><span>{L('Benutzer', 'User')}</span><input type="text" value={user} required autoFocus autoCapitalize="none" autoComplete="username" onChange={event => setUser(event.target.value)} /></label>
        <label className="f"><span>{L('Passwort', 'Password')}</span><input type="password" value={password} required autoComplete="current-password" onChange={event => setPassword(event.target.value)} /></label>
        <Switch label={L('Angemeldet bleiben', 'Stay signed in')} checked={stay} onChange={setStay} />
        {stay && <p className="dim">{L('Das Passwort wird in diesem Browser gespeichert.', 'The password is stored in this browser.')}</p>}
        {failed && <p className="err" role="alert">{L('Benutzer oder Passwort stimmt nicht.', 'User or password is wrong.')}</p>}
        <button className="go">{L('Anmelden', 'Sign in')}</button>
      </form>
    </div>);
}
