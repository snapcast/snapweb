import { clientName, useApp } from '../app';
import { L } from '../i18n';
import { IconButton, Switch } from './Controls';

export default function Devices({ onShowOffline }: { onShowOffline: (_show: boolean) => void }) {
  const { server, hidden, showOffline, openDialog, deleteClient } = useApp();
  const all = server.groups.flatMap(group => group.clients.map(client => ({ client, group }))).filter(({ client }) => !hidden.has(client.id));
  const shown = all.filter(({ client }) => client.connected || showOffline);
  const offline = all.filter(({ client }) => !client.connected).length;
  return (
    <>
      <h1>{L('Geräte', 'Devices')}</h1>
      {shown.length > 0 && <div className="list">
        {shown.map(({ client, group }) =>
          <div key={client.id} className={'dev' + (client.connected ? '' : ' gone')}>
            <div>
              <b>{clientName(client)}</b>
              <p className="dim">{[
                client.connected ? L('Quelle ', 'Source ') + (server.getStream(group.stream_id)?.getName() ?? group.stream_id) : 'Offline',
                L('Latenz ', 'Latency ') + client.config.latency + ' ms',
                client.snapclient.name + ' ' + client.snapclient.version].join(' · ')}</p>
            </div>
            <div className="row">
              <button type="button" className="bad" aria-label={clientName(client) + L(' löschen', ' delete')}
                onClick={() => client.connected ? openDialog({ type: 'delete', id: client.id }) : deleteClient(client.id)}>{L('Löschen', 'Delete')}</button>
              <IconButton icon="more" label={L('Einstellungen: ', 'Settings: ') + clientName(client)} onClick={() => openDialog({ type: 'client', id: client.id })} />
            </div>
          </div>)}
      </div>}
      <div className="card gap"><Switch label={L('Offline-Geräte anzeigen', 'Show offline devices') + ` (${offline})`} checked={showOffline} onChange={onShowOffline} /></div>
    </>);
}
