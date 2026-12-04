const http = require('node:http');
const { WebSocketServer, WebSocket } = require('ws');

const port = Number(process.env.PORT) || 8080;
const allowedOrigins = (process.env.CHAT_ALLOWED_ORIGINS || '')
  .split(',').map(origin => origin.trim()).filter(Boolean);
const maxClients = 100;
const maxMessageChars = 240;
const minMessageIntervalMs = 900;

const server = http.createServer((request, response) => {
  if (request.url === '/health') {
    response.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify({ status: 'ok', service: 'chrono-world-chat' }));
    return;
  }
  response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
  response.end('Chrono World chat server. WebSocket endpoint is this address.\n');
});

const wss = new WebSocketServer({
  noServer: true,
  maxPayload: 4096,
  perMessageDeflate: false
});

server.on('upgrade', (request, socket, head) => {
  const origin = request.headers.origin;
  if (!origin || !allowedOrigins.includes(origin)) {
    socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
    socket.destroy();
    return;
  }
  if (wss.clients.size >= maxClients) {
    socket.write('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');
    socket.destroy();
    return;
  }
  wss.handleUpgrade(request, socket, head, client => wss.emit('connection', client, request));
});

function broadcast(payload) {
  const serialized = JSON.stringify(payload);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) client.send(serialized);
  }
}

wss.on('connection', socket => {
  let lastMessageAt = 0;
  socket.send(JSON.stringify({ type: 'system', text: 'Welcome! Be kind; chat is public and not saved.' }));

  socket.on('message', raw => {
    const now = Date.now();
    if (now - lastMessageAt < minMessageIntervalMs) return;
    lastMessageAt = now;
    let input;
    try { input = JSON.parse(raw.toString()); } catch (_) { return; }
    if (!input || input.type !== 'message') return;
    const name = typeof input.name === 'string' ? input.name.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 16) : '';
    const text = typeof input.text === 'string' ? input.text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, maxMessageChars) : '';
    if (!name || !text) return;
    broadcast({ type: 'message', name, text, time: now });
  });
});

server.listen(port, '0.0.0.0', () => {
  console.log(`Chrono World chat listening on port ${port}`);
  if (allowedOrigins.length === 0) console.warn('Set CHAT_ALLOWED_ORIGINS to your game site origin before allowing chat connections.');
});
