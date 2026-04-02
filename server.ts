import { createServer } from 'http';
import type { IncomingMessage } from 'http';
import type { Duplex } from 'stream';
import next from 'next';
import { WebSocketServer, WebSocket } from 'ws';

const port = parseInt(process.env.PORT || '3000', 10);
const dev = process.env.NODE_ENV !== 'production';
const app = next({ dev });
const handle = app.getRequestHandler();

// ── Finnhub WebSocket ──────────────────────────────────────────────

const FINNHUB_WS_URL = 'wss://ws.finnhub.io';

/** Symbols currently subscribed on the Finnhub upstream connection */
const subscribedSymbols = new Set<string>();

/** Client interest: symbol → set of client WebSockets watching it */
const symbolClients = new Map<string, Set<WebSocket>>();

let finnhubWs: WebSocket | null = null;
let finnhubReconnectTimer: ReturnType<typeof setTimeout> | null = null;

function getFinnhubApiKey(): string {
  return process.env.FINNHUB_API_KEY ?? '';
}

/** Subscribe to a symbol on the upstream Finnhub WS (idempotent) */
function finnhubSubscribe(symbol: string) {
  if (subscribedSymbols.has(symbol)) return;
  if (finnhubWs?.readyState === WebSocket.OPEN) {
    finnhubWs.send(JSON.stringify({ type: 'subscribe', symbol }));
    subscribedSymbols.add(symbol);
  }
}

/** Unsubscribe from a symbol on the upstream Finnhub WS */
function finnhubUnsubscribe(symbol: string) {
  if (!subscribedSymbols.has(symbol)) return;
  if (finnhubWs?.readyState === WebSocket.OPEN) {
    finnhubWs.send(JSON.stringify({ type: 'unsubscribe', symbol }));
  }
  subscribedSymbols.delete(symbol);
}

function connectFinnhub() {
  const apiKey = getFinnhubApiKey();
  if (!apiKey) {
    console.warn('[WS] No FINNHUB_API_KEY set — skipping Finnhub WebSocket');
    return;
  }

  finnhubWs = new WebSocket(`${FINNHUB_WS_URL}?token=${apiKey}`);

  finnhubWs.on('open', () => {
    console.log('[WS] Connected to Finnhub WebSocket');
    // Re-subscribe to any symbols that clients are watching
    for (const symbol of symbolClients.keys()) {
      subscribedSymbols.delete(symbol); // reset so finnhubSubscribe sends the message
      finnhubSubscribe(symbol);
    }
  });

  finnhubWs.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg.type !== 'trade' || !Array.isArray(msg.data)) return;

      // Aggregate latest trade per symbol from this batch
      const latestBySymbol = new Map<
        string,
        { symbol: string; price: number; volume: number; timestamp: number }
      >();

      for (const trade of msg.data) {
        const s: string = trade.s;
        const existing = latestBySymbol.get(s);
        if (!existing || trade.t > existing.timestamp) {
          latestBySymbol.set(s, {
            symbol: s,
            price: trade.p,
            volume: trade.v,
            timestamp: trade.t,
          });
        }
      }

      // Broadcast to interested clients
      for (const [symbol, tradeData] of latestBySymbol) {
        const clients = symbolClients.get(symbol);
        if (!clients) continue;
        const payload = JSON.stringify({
          type: 'price',
          ...tradeData,
        });
        for (const client of clients) {
          if (client.readyState === WebSocket.OPEN) {
            client.send(payload);
          }
        }
      }
    } catch {
      // Ignore malformed messages
    }
  });

  finnhubWs.on('close', () => {
    console.log('[WS] Finnhub WebSocket disconnected — reconnecting in 5s');
    subscribedSymbols.clear();
    scheduleReconnect();
  });

  finnhubWs.on('error', (err) => {
    console.error('[WS] Finnhub WebSocket error:', err.message);
  });
}

function scheduleReconnect() {
  if (finnhubReconnectTimer) return;
  finnhubReconnectTimer = setTimeout(() => {
    finnhubReconnectTimer = null;
    connectFinnhub();
  }, 5000);
}

// ── Client WebSocket Server ────────────────────────────────────────

function removeClientFromSymbol(client: WebSocket, symbol: string) {
  const clients = symbolClients.get(symbol);
  if (!clients) return;
  clients.delete(client);
  if (clients.size === 0) {
    symbolClients.delete(symbol);
    finnhubUnsubscribe(symbol);
  }
}

function handleClientConnection(client: WebSocket) {
  const clientSymbols = new Set<string>();

  client.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'subscribe' && typeof msg.symbol === 'string') {
        const symbol = msg.symbol.toUpperCase();
        clientSymbols.add(symbol);
        if (!symbolClients.has(symbol)) {
          symbolClients.set(symbol, new Set());
        }
        symbolClients.get(symbol)!.add(client);
        finnhubSubscribe(symbol);
      } else if (msg.type === 'unsubscribe' && typeof msg.symbol === 'string') {
        const symbol = msg.symbol.toUpperCase();
        clientSymbols.delete(symbol);
        removeClientFromSymbol(client, symbol);
      }
    } catch {
      // Ignore malformed messages
    }
  });

  client.on('close', () => {
    for (const symbol of clientSymbols) {
      removeClientFromSymbol(client, symbol);
    }
  });
}

// ── Server Bootstrap ───────────────────────────────────────────────

app.prepare().then(() => {
  const server = createServer((req, res) => {
    handle(req, res);
  });

  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    // Only handle WebSocket upgrades to /ws path
    const { pathname } = new URL(req.url ?? '/', `http://${req.headers.host}`);
    if (pathname === '/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on('connection', handleClientConnection);

  // Connect to Finnhub upstream
  connectFinnhub();

  server.listen(port, () => {
    console.log(
      `> Server listening at http://localhost:${port} as ${
        dev ? 'development' : process.env.NODE_ENV
      }`,
    );
  });
});
