import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const MAX_PEERS_PER_ROOM = 12;

interface VoicePeer {
  id: string;
  name: string;
  room: string;
  muted: boolean;
  deafened: boolean;
  ws: WebSocket;
  isAlive: boolean;
}

type ClientSignalMessage =
  | { type: 'voice:join'; room: string; name?: string }
  | { type: 'voice:leave' }
  | { type: 'voice:offer'; to: string; sdp: unknown }
  | { type: 'voice:answer'; to: string; sdp: unknown }
  | { type: 'voice:ice'; to: string; candidate: unknown }
  | { type: 'voice:state'; muted?: boolean; deafened?: boolean; name?: string };

const rooms = new Map<string, Map<string, VoicePeer>>();

function sanitizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 24);
}

function sanitizeDisplayName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Explorer';
  const cleaned = raw.replace(/[\r\n\t<>]/g, '').trim().slice(0, 24);
  return cleaned || 'Explorer';
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(
  roomId: string,
  payload: Record<string, unknown>,
  excludePeerId?: string
) {
  const room = rooms.get(roomId);
  if (!room) return;
  for (const [peerId, peer] of room.entries()) {
    if (peerId === excludePeerId) continue;
    sendJson(peer.ws, payload);
  }
}

function removePeerFromRoom(peer: VoicePeer) {
  if (!peer.room) return;
  const room = rooms.get(peer.room);
  if (room) {
    room.delete(peer.id);
    if (room.size === 0) {
      rooms.delete(peer.room);
    } else {
      broadcastRoom(peer.room, {
        type: 'voice:peer-left',
        peerId: peer.id,
      });
    }
  }
  peer.room = '';
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, voiceRooms: rooms.size });
  });

  const server = http.createServer(app);

  // Real-time WebRTC signaling server for live multi-user voice rooms (/ws/voice)
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 64 * 1024,
  });

  server.on('upgrade', (req, socket, head) => {
    const urlPath = (req.url || '').split('?')[0];
    if (urlPath === '/ws/voice') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    }
  });

  wss.on('connection', (ws) => {
    const peerId = `p_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
    const peer: VoicePeer = {
      id: peerId,
      name: 'Explorer',
      room: '',
      muted: false,
      deafened: false,
      ws,
      isAlive: true,
    };

    sendJson(ws, { type: 'voice:welcome', peerId });

    ws.on('pong', () => {
      peer.isAlive = true;
    });

    ws.on('message', (rawData) => {
      let msg: ClientSignalMessage | null = null;
      try {
        const text = typeof rawData === 'string' ? rawData : rawData.toString('utf8');
        msg = JSON.parse(text) as ClientSignalMessage;
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'voice:join') {
        const roomCode = sanitizeRoomCode(msg.room);
        if (!roomCode) {
          sendJson(ws, { type: 'voice:error', message: 'Enter a valid room code.' });
          return;
        }
        if (peer.room && peer.room !== roomCode) {
          removePeerFromRoom(peer);
        }

        let room = rooms.get(roomCode);
        if (!room) {
          room = new Map<string, VoicePeer>();
          rooms.set(roomCode, room);
        }
        if (!room.has(peer.id) && room.size >= MAX_PEERS_PER_ROOM) {
          sendJson(ws, { type: 'voice:error', message: 'Voice room is full (max 12 players).' });
          return;
        }

        peer.name = sanitizeDisplayName(msg.name);
        peer.room = roomCode;
        peer.muted = false;
        peer.deafened = false;

        const existingPeers = Array.from(room.values())
          .filter((p) => p.id !== peer.id)
          .map((p) => ({
            peerId: p.id,
            name: p.name,
            muted: p.muted,
            deafened: p.deafened,
          }));

        room.set(peer.id, peer);

        sendJson(ws, {
          type: 'voice:joined',
          room: roomCode,
          peerId: peer.id,
          peers: existingPeers,
        });

        broadcastRoom(
          roomCode,
          {
            type: 'voice:peer-joined',
            peer: {
              peerId: peer.id,
              name: peer.name,
              muted: peer.muted,
              deafened: peer.deafened,
            },
          },
          peer.id
        );
        return;
      }

      if (msg.type === 'voice:leave') {
        removePeerFromRoom(peer);
        sendJson(ws, { type: 'voice:left' });
        return;
      }

      if (!peer.room) return;
      const room = rooms.get(peer.room);
      if (!room) return;

      if (msg.type === 'voice:state') {
        if (typeof msg.muted === 'boolean') peer.muted = msg.muted;
        if (typeof msg.deafened === 'boolean') peer.deafened = msg.deafened;
        if (typeof msg.name === 'string') peer.name = sanitizeDisplayName(msg.name);
        broadcastRoom(
          peer.room,
          {
            type: 'voice:peer-state',
            peerId: peer.id,
            name: peer.name,
            muted: peer.muted,
            deafened: peer.deafened,
          },
          peer.id
        );
        return;
      }

      if (msg.type === 'voice:offer' || msg.type === 'voice:answer' || msg.type === 'voice:ice') {
        if (typeof msg.to !== 'string') return;
        const target = room.get(msg.to);
        if (!target) return;
        sendJson(target.ws, {
          type: msg.type,
          from: peer.id,
          name: peer.name,
          ...(msg.type === 'voice:ice' ? { candidate: msg.candidate } : { sdp: msg.sdp }),
        });
      }
    });

    ws.on('close', () => {
      removePeerFromRoom(peer);
    });

    ws.on('error', () => {
      removePeerFromRoom(peer);
    });
  });

  const heartbeat = setInterval(() => {
    for (const room of rooms.values()) {
      for (const peer of room.values()) {
        if (!peer.isAlive) {
          peer.ws.terminate();
          removePeerFromRoom(peer);
          continue;
        }
        peer.isAlive = false;
        peer.ws.ping();
      }
    }
  }, 30000);

  wss.on('close', () => {
    clearInterval(heartbeat);
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: false,
        ws: false,
        watch: {
          ignored: ['**/dist/**', '**/dev-dist/**', '**/public/assets/aistudio/**', '**/.git/**'],
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT} (${IS_PROD ? 'prod' : 'dev'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
