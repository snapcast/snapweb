import { useEffect, useRef, useState, type ReactNode } from 'react';
import { clientName, givenName, joinedName, useApp, type DialogState } from '../app';
import { L } from '../i18n';
import { Snapcast } from '../snapcontrol';

function Dialog({ onCancel, onSubmit, children }: { onCancel: () => void, onSubmit?: () => void, children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} onCancel={event => { event.preventDefault(); onCancel(); }}>
      <form onSubmit={event => { event.preventDefault(); onSubmit?.(); }}>{children}</form>
    </dialog>);
}

function Buttons({ onCancel }: { onCancel: () => void }) {
  return <div className="end"><button type="button" onClick={onCancel}>{L('Abbrechen', 'Cancel')}</button><button className="go">{L('Speichern', 'Save')}</button></div>;
}

function GroupDialog({ group, close }: { group: Snapcast.Group, close: () => void }) {
  const { control, server, showOffline, hidden, refresh } = useApp();
  const [name, setName] = useState(givenName(group));
  const [members, setMembers] = useState(() => new Set(group.clients.map(client => client.id)));
  const [error, setError] = useState('');
  const stream = (g: Snapcast.Group) => server.getStream(g.stream_id)?.getName() ?? g.stream_id;
  const choices = server.groups.flatMap(g => g.clients.map(client => ({ client, group: g })))
    .filter(({ client, group: g }) => !hidden.has(client.id) && (client.connected || showOffline || g === group));

  function save() {
    const newName = name.trim();
    if (members.size === 0)
      return setError(L('Wähle mindestens einen Lautsprecher.', 'Select at least one speaker.'));
    if (newName && server.groups.some(g => g !== group && g.name === newName))
      return setError(L('Diesen Gruppennamen gibt es schon.', 'That group name is already in use.'));
    if (newName !== givenName(group))
      control.setGroupName(group.id, newName);
    const old = group.clients.map(client => client.id);
    if (old.length !== members.size || old.some(id => !members.has(id)))
      control.setClients(group.id, [...members]);
    refresh();
    close();
  }

  return (
    <Dialog onCancel={close} onSubmit={save}>
      <div><h2>{L('Gruppe bearbeiten', 'Edit group')}</h2><p className="dim">{L('Alle ausgewählten spielen synchron dieselbe Quelle: ', 'All selected speakers play the same source in sync: ') + stream(group)}</p></div>
      <label className="f"><span>{L('Gruppenname', 'Group name')}</span><input type="text" value={name} placeholder={joinedName(group.clients)} maxLength={60} autoComplete="off" onChange={event => setName(event.target.value)} /></label>
      <div>{choices.map(({ client, group: g }) =>
        <label key={client.id} className="pick">
          <input type="checkbox" checked={members.has(client.id)} onChange={event => {
            const next = new Set(members);
            if (event.target.checked)
              next.add(client.id);
            else
              next.delete(client.id);
            setMembers(next);
          }} />
          <span>{clientName(client)}<span className="dim">{!client.connected ? 'Offline' : g === group ? L('In dieser Gruppe', 'In this group') : L('Spielt ', 'Playing ') + stream(g)}</span></span>
        </label>)}
      </div>
      {error && <p className="err" role="alert">{error}</p>}
      <Buttons onCancel={close} />
    </Dialog>);
}

function ClientDialog({ client, close }: { client: Snapcast.Client, close: () => void }) {
  const { control, openDialog, deleteClient, refresh } = useApp();
  const [name, setName] = useState(client.config.name);
  const [oldLatency] = useState(client.config.latency);
  const [latency, setLatency] = useState(String(client.config.latency));

  // Send it right away, to hear the difference
  function changeLatency(value: string) {
    setLatency(value);
    control.setClientLatency(client.id, Math.round(Number(value)) || 0);
  }

  function cancel() {
    control.setClientLatency(client.id, oldLatency);
    refresh();
    close();
  }

  function save() {
    control.setClientName(client.id, name.trim());
    refresh();
    close();
  }

  const info = [['Client', client.snapclient.name + ' ' + client.snapclient.version], ['Host', client.host.name], [L('System', 'OS'), client.host.os], ['IP', client.host.ip], ['MAC', client.host.mac], ['ID', client.id]];
  return (
    <Dialog onCancel={cancel} onSubmit={save}>
      <h2>{clientName(client)}</h2>
      <label className="f"><span>Name</span><input type="text" value={name} placeholder={client.host.name} maxLength={60} autoComplete="off" onChange={event => setName(event.target.value)} /></label>
      <div>
        <label className="f"><span>{L('Latenz in ms', 'Latency in ms')}</span><input type="number" step={1} value={latency} onChange={event => changeLatency(event.target.value)} /></label>
        <div className="step">{[-1, 1].map(sign => [1, 5, 10, 50, 100].map(step =>
          <button type="button" key={sign * step} onClick={() => changeLatency(String((Number(latency) || 0) + sign * step))}>{(sign < 0 ? '−' : '+') + step}</button>))}
        </div>
        <p className="dim">{L('Sofort hörbar. Gleicht aus, wenn dieser Lautsprecher nachhinkt.', 'Audible right away. Compensates when this speaker lags behind.')}</p>
      </div>
      <dl>{info.map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
      <div><button type="button" className="bad" onClick={() => {
        cancel();
        if (client.connected)
          openDialog({ type: 'delete', id: client.id });
        else
          deleteClient(client.id);
      }}>{L('Gerät löschen', 'Delete device')}</button></div>
      <Buttons onCancel={cancel} />
    </Dialog>);
}

function DeleteDialog({ client, close }: { client: Snapcast.Client, close: () => void }) {
  const { deleteClient } = useApp();
  return (
    <Dialog onCancel={close}>
      <h2>{L(`${clientName(client)} löschen?`, `Delete ${clientName(client)}?`)}</h2>
      <p>{L('Name, Gruppe und Latenz gehen verloren. Das Gerät ist noch verbunden: Es spielt weiter und erscheint beim nächsten Verbinden als neues Gerät. Schalte es vorher aus, wenn es wegbleiben soll.',
        'Name, group and latency are lost. The device is still connected: it keeps playing and shows up as a new device when it next connects. Turn it off first if it should stay away.')}</p>
      <div className="end">
        <button type="button" onClick={close}>{L('Abbrechen', 'Cancel')}</button>
        <button type="button" className="go" onClick={() => { close(); deleteClient(client.id); }}>{L('Trotzdem löschen', 'Delete anyway')}</button>
      </div>
    </Dialog>);
}

export default function Dialogs({ dialog }: { dialog: DialogState }) {
  const { server, openDialog } = useApp();
  const close = () => openDialog(null);
  if (dialog?.type === 'group') {
    const group = server.getGroup(dialog.id);
    return group && <GroupDialog key={dialog.id} group={group} close={close} />;
  }
  const client = dialog && server.getClient(dialog.id);
  if (!client)
    return null;
  return dialog.type === 'client' ? <ClientDialog key={client.id} client={client} close={close} /> : <DeleteDialog client={client} close={close} />;
}
