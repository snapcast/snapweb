// Simulated snapserver with sample data, to work on Snapweb without a real one.
//   node dev/mock-server.mjs [--auth]      then: VITE_APP_SNAPSERVER_HOST=127.0.0.1:1780 npm run dev
// With --auth it wants the user "familie" with the password "tür".
// GET /log returns the requests received so far, without the login.
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';

const PORT = Number(process.env.PORT ?? 1780), AUTH = process.argv.includes('--auth');
const LOGIN = Buffer.from('familie:tür').toString('base64');
const RATE = 48000, CHUNK_MS = 20, BUFFER_MS = 1000;
const log = [];

const client = (id, name, percent, extra = {}) => ({
  id, connected: true, host: { arch: 'xtensa', ip: '192.0.2.10', mac: '02:00:00:00:00:10', name: id, os: 'ESP-IDF 5.5' },
  snapclient: { name: 'Snapclient', protocolVersion: 2, version: '0.9.1' }, lastSeen: { sec: 0, usec: 0 },
  config: { instance: 1, latency: 0, name, volume: { muted: false, percent } }, ...extra
});
const group = (id, name, stream_id, clients) => ({ id, name, stream_id, muted: false, clients });
const stream = (id, query, status, properties) => ({ id, status, properties, uri: { raw: '', scheme: 'pipe', host: '', path: '/tmp/' + id, fragment: '', query: { name: id, ...query } } });
const none = { canControl: false, canGoNext: false, canGoPrevious: false, canPause: false, canPlay: false, canSeek: false };
const state = {
  server: { host: { arch: 'x86_64', ip: '', mac: '', name: 'mock', os: 'Mock' }, snapserver: { controlProtocolVersion: 1, name: 'Snapserver', protocolVersion: 1, version: '0.35.0' } },
  streams: [
    stream('spotify', { display_name: 'Musik', player_url: 'http://127.0.0.1:8081/' }, 'playing', { canControl: true, canGoNext: true, canGoPrevious: true, canPause: true, canPlay: true, canSeek: true, playbackStatus: 'playing', position: 97, metadata: { title: 'Nachtzug nach Norden', artist: ['Linie Neun'], album: 'Fahrplan', duration: 252, artUrl: 'http://127.0.0.1:9/missing.png' } }),
    stream('default', {}, 'playing', none),
    stream('tv', { display_name: 'Fernseher', player_url: 'javascript:alert(1)' }, 'idle', none)],
  groups: [
    group('g1', 'Erdgeschoss', 'spotify', [client('wohnzimmer', 'Wohnzimmer', 46), client('kueche', 'Küche', 62), client('esszimmer', 'Esszimmer', 38)]),
    group('g2', '', 'default', [client('bad', '', 30)]),
    group('g3', '', 'spotify', [client('schlafzimmer', 'Schlafzimmer', 22)]),
    group('g4', '', 'spotify', [client('terrasse', 'Terrasse', 70, { connected: false })])]
};
const clients = () => state.groups.flatMap(g => g.clients);
const findClient = id => clients().find(c => c.id === id);
const findGroup = id => state.groups.find(g => g.id === id);
const clean = () => { state.groups = state.groups.filter(g => g.clients.length); };
let nextGroup = 10;

const methods = {
  'Server.GetStatus': () => ({ result: { server: state } }),
  'Server.DeleteClient': ({ id }) => { for (const g of state.groups) g.clients = g.clients.filter(c => c.id !== id); clean(); return { result: { server: state }, notify: ['Server.OnUpdate', { server: state }] }; },
  'Client.SetVolume': ({ id, volume }) => { findClient(id).config.volume = volume; settings(id); return { result: { volume }, notify: ['Client.OnVolumeChanged', { id, volume }] }; },
  'Client.SetLatency': ({ id, latency }) => { findClient(id).config.latency = latency; return { result: { latency }, notify: ['Client.OnLatencyChanged', { id, latency }] }; },
  'Client.SetName': ({ id, name }) => { findClient(id).config.name = name; return { result: { name }, notify: ['Client.OnNameChanged', { id, name }] }; },
  'Group.SetName': ({ id, name }) => { findGroup(id).name = name; return { result: { name }, notify: ['Group.OnNameChanged', { id, name }] }; },
  'Group.SetMute': ({ id, mute }) => { findGroup(id).muted = mute; return { result: { mute }, notify: ['Group.OnMute', { id, mute }] }; },
  'Group.SetStream': ({ id, stream_id }) => { findGroup(id).stream_id = stream_id; return { result: { stream_id }, notify: ['Group.OnStreamChanged', { id, stream_id }] }; },
  'Group.SetClients': ({ id, clients: ids }) => {
    const target = findGroup(id), wanted = ids.map(findClient);
    for (const c of target.clients.filter(c => !ids.includes(c.id))) state.groups.push(group('n' + nextGroup++, '', target.stream_id, [c]));
    for (const g of state.groups) if (g !== target) g.clients = g.clients.filter(c => !ids.includes(c.id));
    target.clients = wanted; clean();
    return { result: { server: state }, notify: ['Server.OnUpdate', { server: state }] };
  },
  'Stream.Control': ({ id, command, params }) => {
    const { properties } = state.streams.find(s => s.id === id);
    if (command === 'play' || command === 'pause') properties.playbackStatus = command === 'play' ? 'playing' : 'paused';
    if (command === 'setPosition') properties.position = params.position;
    broadcast('Stream.OnProperties', { id, properties });
    return { result: 'ok' };
  }
};

/* ---- WebSocket ---- */
const controls = new Set(), players = new Map();
function frame(data) {
  const payload = Buffer.from(data), n = payload.length, op = typeof data === 'string' ? 0x81 : 0x82;
  const head = n < 126 ? Buffer.from([op, n]) : n < 65536 ? Buffer.from([op, 126, n >> 8, n & 255]) : (() => { const b = Buffer.alloc(10); b[0] = op; b[1] = 127; b.writeBigUInt64BE(BigInt(n), 2); return b; })();
  return Buffer.concat([head, payload]);
}
function readFrames(socket, onMessage) {
  let buffer = Buffer.alloc(0);
  socket.on('data', data => {
    buffer = Buffer.concat([buffer, data]);
    while (buffer.length >= 6) {
      let n = buffer[1] & 127, at = 2;
      if (n === 126) { if (buffer.length < 8) return; n = buffer.readUInt16BE(2); at = 4; }
      if (buffer.length < at + 4 + n) return;
      const mask = buffer.subarray(at, at + 4), payload = Buffer.from(buffer.subarray(at + 4, at + 4 + n)).map((b, i) => b ^ mask[i & 3]), op = buffer[0] & 15;
      buffer = buffer.subarray(at + 4 + n);
      if (op === 8) return socket.end();
      if (op === 1 || op === 2) onMessage(payload);
    }
  });
  socket.on('error', () => socket.destroy());
}
const broadcast = (method, params, except) => { for (const s of controls) if (s !== except && s.authorized) s.write(frame(JSON.stringify({ jsonrpc: '2.0', method, params }))); };

function onControl(socket) {
  controls.add(socket);
  socket.authorized = !AUTH;
  socket.on('close', () => controls.delete(socket));
  readFrames(socket, data => {
    const { id, method, params } = JSON.parse(data);
    const reply = body => socket.write(frame(JSON.stringify({ jsonrpc: '2.0', id, ...body })));
    if (method === 'Server.Authenticate') {
      socket.authorized = params.scheme === 'Basic' && params.param === LOGIN;
      log.push({ method, ok: socket.authorized });
      return reply(socket.authorized ? { result: 'ok' } : { error: { code: 4, message: 'Wrong password' } });
    }
    log.push({ method, params });
    if (!socket.authorized) return reply({ error: { code: 401, message: 'Unauthorized' } });
    const { result, notify } = methods[method](params);
    reply({ result });
    if (notify) broadcast(...notify, socket);
  });
}

/* ---- audio: a quiet 440 Hz tone as PCM ---- */
const now = () => performance.now() + 5000;
function message(type, body, refersTo = 0) {
  const head = Buffer.alloc(26), ms = now();
  head.writeUInt16LE(type, 0); head.writeUInt16LE(refersTo, 4);
  head.writeInt32LE(Math.floor(ms / 1000), 14); head.writeInt32LE(Math.floor(ms * 1000) % 1000000, 18); head.writeUInt32LE(body.length, 22);
  return frame(Buffer.concat([head, body]));
}
const text = value => { const b = Buffer.from(value), n = Buffer.alloc(4); n.writeUInt32LE(b.length); return Buffer.concat([n, b]); };
function settings(id) {
  const { volume, latency } = findClient(id).config;
  players.get(id)?.write(message(3, text(JSON.stringify({ bufferMs: BUFFER_MS, latency, volume: volume.percent, muted: volume.muted }))));
}
function onStream(socket) {
  let id, timer;
  socket.on('close', () => {
    clearInterval(timer);
    if (id && findClient(id)) { findClient(id).connected = false; broadcast('Client.OnDisconnect', { id, client: findClient(id) }); }
  });
  readFrames(socket, data => {
    const type = data.readUInt16LE(0);
    if (type === 4) {
      const latency = Buffer.alloc(8), ms = now() - (data.readInt32LE(6) * 1000 + data.readInt32LE(10) / 1000), sec = Math.floor(ms / 1000);
      latency.writeInt32LE(sec, 0); latency.writeInt32LE(Math.floor((ms - sec * 1000) * 1000), 4);
      return socket.write(message(4, latency, data.readUInt16LE(2)));
    }
    if (type !== 5) return;
    const hello = JSON.parse(data.subarray(30, 30 + data.readUInt32LE(26)));
    const ok = !AUTH || hello.Auth?.param === LOGIN;
    log.push({ stream: hello.ClientName, ok });
    if (!ok) {
      const code = Buffer.alloc(4); code.writeUInt32LE(401);
      return socket.end(message(8, Buffer.concat([code, text('Unauthorized'), text('Authentication required')])));
    }
    id = hello.ID;
    if (!findClient(id)) state.groups.push(group('n' + nextGroup++, '', 'spotify', [client(id, '', 80, { host: { arch: 'web', ip: '127.0.0.1', mac: hello.MAC, name: hello.HostName, os: hello.OS }, snapclient: { name: hello.ClientName, protocolVersion: 2, version: hello.Version } })]));
    findClient(id).connected = true;
    players.set(id, socket);
    broadcast('Server.OnUpdate', { server: state });
    settings(id);
    const wav = Buffer.alloc(44);
    wav.write('RIFF', 0); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22); wav.writeUInt32LE(RATE, 24); wav.writeUInt32LE(RATE * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36);
    socket.write(message(1, Buffer.concat([text('pcm'), text(wav)])));
    let at = now(), sample = 0;
    timer = setInterval(() => {
      for (; at < now(); at += CHUNK_MS) {
        const frames = RATE * CHUNK_MS / 1000, body = Buffer.alloc(12 + frames * 4);
        body.writeInt32LE(Math.floor(at / 1000), 0); body.writeInt32LE(Math.floor(at * 1000) % 1000000, 4); body.writeUInt32LE(frames * 4, 8);
        for (let i = 0; i < frames; i++, sample++) { const v = Math.round(3277 * Math.sin(2 * Math.PI * 440 * sample / RATE)); body.writeInt16LE(v, 12 + i * 4); body.writeInt16LE(v, 14 + i * 4); }
        socket.write(message(2, body));
      }
    }, CHUNK_MS);
  });
}

const http = createServer((req, res) => { res.setHeader('Access-Control-Allow-Origin', '*'); res.end(req.url === '/log' ? JSON.stringify(log) : 'Snapserver mock'); });
http.on('upgrade', (req, socket) => {
  const accept = createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  (req.url === '/stream' ? onStream : onControl)(socket);
});
http.listen(PORT, '127.0.0.1', () => console.log(`Snapserver mock on 127.0.0.1:${PORT}, authorization ${AUTH ? 'on' : 'off'}`));
