import { createContext, useContext } from 'react';
import { L } from './i18n';
import { SnapControl, Snapcast } from './snapcontrol';
import { SnapStream } from './snapstream';

export type Toast = { text: string, action?: { label: string, run: () => void }, sticky?: boolean };
export type DialogState = { type: 'group' | 'client' | 'delete', id: string } | null;

type AppContext = {
  control: SnapControl;
  server: Snapcast.Server;
  showOffline: boolean;
  /// clients that are deleted, unless the user takes it back
  hidden: ReadonlySet<string>;
  /// render again, after the server state was changed locally
  refresh: () => void;
  openDialog: (_dialog: DialogState) => void;
  deleteClient: (_id: string) => void;
};

export const App = createContext<AppContext>(null!);
export const useApp = () => useContext(App);

export const clientName = (client: Snapcast.Client) =>
  client.config.name || (client.id === SnapStream.getClientId() ? L('Dieser Browser', 'This browser') : client.host.name);

export function joinedName(clients: Snapcast.Client[]) {
  const names = clients.map(clientName);
  return names.length > 1 ? names.slice(0, -1).join(', ') + L(' und ', ' and ') + names[names.length - 1] : names[0] ?? '';
}

export const visibleClients = (group: Snapcast.Group, app: { showOffline: boolean, hidden: ReadonlySet<string> }) =>
  group.clients.filter(client => (client.connected || app.showOffline) && !app.hidden.has(client.id));

/// The name the user gave the group. Music Assistant names its groups 'ma_<MAC>', that's not meant to be read
export const givenName = (group: Snapcast.Group) => /^ma_[0-9a-f]+$/i.test(group.name) ? '' : group.name;

export const groupName = (group: Snapcast.Group, app: { showOffline: boolean, hidden: ReadonlySet<string> }) => {
  const clients = visibleClients(group, app);
  return givenName(group) || joinedName(clients.length ? clients : group.clients);
};
