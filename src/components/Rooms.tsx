import { useEffect, useRef, useState } from 'react';
import { groupName, clientName, joinedName, useApp, visibleClients } from '../app';
import { L } from '../i18n';
import { Snapcast } from '../snapcontrol';
import { IconButton, MuteButton, Range } from './Controls';

const percent = (value: number) => Math.round(value) + ' %';
const time = (seconds: number) => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');

function Cover({ url }: { url?: string }) {
  const [failed, setFailed] = useState<string>();
  if (url && url !== failed)
    return <img className="art" src={url} alt="" onError={() => setFailed(url)} />;
  return (
    <svg className="art" viewBox="0 0 104 104" aria-hidden="true">
      <rect width="104" height="104" fill="#073a3f" />
      <circle cx="52" cy="52" r="38" fill="#0c1314" />
      <g fill="none" stroke="#2f4a4a"><circle cx="52" cy="52" r="32" /><circle cx="52" cy="52" r="26" /><circle cx="52" cy="52" r="20" /></g>
      <circle cx="52" cy="52" r="13" fill="#ff8a57" /><circle cx="52" cy="52" r="3" fill="#0c1314" />
    </svg>);
}

function Position({ stream, duration }: { stream: Snapcast.Stream, duration: number }) {
  const { control } = useApp();
  const [, tick] = useState(0);
  const playing = stream.isPlaying();
  useEffect(() => {
    if (!playing)
      return;
    const timer = setInterval(() => tick(n => n + 1), 1000);
    return () => clearInterval(timer);
  }, [playing]);

  const position = stream.getPosition();
  return (
    <div className="pos">
      <span>{time(position)}</span>
      <Range min={0} max={duration} value={position} disabled={!stream.properties.canSeek} aria-label={L('Position im Titel', 'Position in track')}
        onCommit={value => control.setPosition(stream.id, value)} />
      <span>{time(duration)}</span>
    </div>);
}

function NowPlaying({ group, stream }: { group: Snapcast.Group, stream: Snapcast.Stream | null }) {
  const app = useApp();
  const properties = stream?.properties;
  const metadata = properties?.metadata;
  const duration = metadata?.duration;
  const playing = Boolean(stream?.isPlaying());
  const playerUrl = stream?.getPlayerUrl();
  const others = app.server.groups.filter(other => other !== group && other.stream_id === group.stream_id && other.clients.some(client => client.connected && !app.hidden.has(client.id)));
  const command = (name: string) => app.control.control(group.stream_id, name);

  return (
    <>
      <div className="track">
        <Cover url={metadata?.artUrl} />
        <div>
          {metadata?.title ?
            <><strong>{metadata.title}</strong><p>{[metadata.artist?.join(', '), metadata.album].filter(Boolean).join(' · ')}</p></> :
            <><strong>{stream?.getName() ?? L('Keine Quelle', 'No source')}</strong><p>{playing ? L('Läuft. Diese Quelle liefert keine Titelinfos.', 'Playing. This source sends no track info.') : L('Gerade kein Ton', 'No sound right now')}</p></>}
        </div>
      </div>
      {stream && duration && properties?.position !== undefined ? <Position stream={stream} duration={duration} /> : null}
      {properties?.canControl &&
        <div className="ctl">
          <IconButton icon="previous" label={L('Vorheriger Titel', 'Previous track')} disabled={!properties.canGoPrevious} onClick={() => command('previous')} />
          <IconButton icon={playing ? 'pause' : 'play'} className="play" label={playing ? 'Pause' : L('Wiedergabe', 'Play')} disabled={playing ? !properties.canPause : !properties.canPlay} onClick={() => command(playing ? 'pause' : 'play')} />
          <IconButton icon="next" label={L('Nächster Titel', 'Next track')} disabled={!properties.canGoNext} onClick={() => command('next')} />
        </div>}
      <label className="src"><span>{L('Quelle', 'Source')}</span>
        <select value={group.stream_id} onChange={event => { app.control.setStream(group.id, event.target.value); app.refresh(); }}>
          {!stream && <option value={group.stream_id}>{group.stream_id}</option>}
          {app.server.streams.map(s => <option key={s.id} value={s.id}>{s.getName()}</option>)}
        </select>
      </label>
      {playerUrl && <div><a className="button" href={playerUrl} target="_blank" rel="noopener noreferrer">{L('Player öffnen', 'Open player')}</a></div>}
      {properties?.canControl && others.length > 0 && <p>{L('Pause gilt auch für ', 'Pause also affects ') + others.map(other => groupName(other, app)).join(', ')}.</p>}
    </>);
}

function ClientVolume({ client }: { client: Snapcast.Client }) {
  const { control, refresh, openDialog } = useApp();
  const { muted, percent: volume } = client.config.volume;
  const name = clientName(client);
  const set = (value: number, mute: boolean) => { control.setVolume(client.id, value, mute); refresh(); };
  return (
    <div className={'vol' + (client.connected && !muted ? '' : ' off')}>
      <MuteButton muted={muted} label={L('Stumm: ', 'Mute: ') + name} onClick={() => set(volume, !muted)} />
      <label className="mid">
        <span className="line"><span>{name}</span><output>{client.connected ? percent(volume) : 'offline'}</output></span>
        <Range min={0} max={100} value={volume} disabled={!client.connected} onSlide={value => set(value, false)} />
      </label>
      <IconButton icon="more" label={L('Einstellungen: ', 'Settings: ') + name} onClick={() => openDialog({ type: 'client', id: client.id })} />
    </div>);
}

function GroupVolume({ group, clients }: { group: Snapcast.Group, clients: Snapcast.Client[] }) {
  const { control, refresh } = useApp();
  // volumes when the drag began: moving down and up again keeps the balance between the clients
  const start = useRef<{ average: number, volumes: Map<string, number> } | null>(null);
  const average = clients.reduce((sum, client) => sum + client.config.volume.percent, 0) / clients.length;

  function slide(value: number) {
    start.current ??= { average, volumes: new Map(clients.map(client => [client.id, client.config.volume.percent])) };
    const { average: from, volumes } = start.current;
    for (const client of clients) {
      const old = volumes.get(client.id) ?? client.config.volume.percent;
      const volume = value < from ? old * value / from : from < 100 ? old + (value - from) / (100 - from) * (100 - old) : old;
      control.setVolume(client.id, volume);
    }
    refresh();
  }

  return (
    <div className={'vol all' + (group.muted ? ' off' : '')}>
      <MuteButton muted={group.muted} label={L('Alle stummschalten', 'Mute all')} onClick={() => { control.muteGroup(group.id, !group.muted); refresh(); }} />
      <label className="mid">
        <span className="line"><span>{L('Alle zusammen', 'All together')}</span><output>{percent(average)}</output></span>
        <Range min={0} max={100} value={average} onSlide={slide} onCommit={() => { start.current = null; }} />
      </label>
      <span />
    </div>);
}

function Room({ group }: { group: Snapcast.Group }) {
  const app = useApp();
  const clients = visibleClients(group, app);
  const connected = clients.filter(client => client.connected);
  const name = groupName(group, app);
  const members = joinedName(clients);
  return (
    <section className="room" aria-label={name}>
      <div className="now">
        <div className="top">
          <div><h2>{name}</h2>{members !== name && <p>{members}</p>}{group.muted && <p>{L('Stummgeschaltet', 'Muted')}</p>}</div>
          {connected.length < 2 && <MuteButton muted={group.muted} label={L('Raum stummschalten', 'Mute room')} onClick={() => { app.control.muteGroup(group.id, !group.muted); app.refresh(); }} />}
        </div>
        <NowPlaying group={group} stream={app.server.getStream(group.stream_id)} />
      </div>
      <div className="vols">
        {connected.length > 1 && <GroupVolume group={group} clients={connected} />}
        {clients.map(client => <ClientVolume key={client.id} client={client} />)}
      </div>
      <div className="foot"><button type="button" onClick={() => app.openDialog({ type: 'group', id: group.id })}>{L('Gruppe bearbeiten', 'Edit group')}</button></div>
    </section>);
}

export default function Rooms() {
  const app = useApp();
  const groups = app.server.groups.filter(group => visibleClients(group, app).length > 0);
  const connected = app.server.groups.flatMap(group => group.clients).filter(client => client.connected && !app.hidden.has(client.id)).length;
  return (
    <>
      <h1>{L('Räume', 'Rooms')}</h1>
      <p className="lead">{connected === 0 ? L('Kein Lautsprecher verbunden', 'No speaker connected') : connected === 1 ? L('1 Lautsprecher verbunden', '1 speaker connected') : connected + L(' Lautsprecher verbunden', ' speakers connected')}</p>
      <div className="rooms">{groups.map(group => <Room key={group.id} group={group} />)}</div>
    </>);
}
