'use strict';
// Local LAN relay + static host. No media files are uploaded to this server.
const http = require('node:http');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { WebSocketServer, WebSocket } = require('ws');
const ROOT = __dirname;
const PORT = Number(process.env.PORT || 8787);
const TOKEN = process.env.FRANKLIN_LAN_TOKEN || '';
const MAX_PAYLOAD = 5 * 1024 * 1024;
const state = Object.create(null);
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/manifest+json; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.css':'text/css; charset=utf-8','.ico':'image/x-icon'};
function safePath(urlPath) {
  let pathname;
  try { pathname = decodeURIComponent(new URL(urlPath, 'http://local').pathname); } catch (_) { return null; }
  if (pathname === '/') pathname = '/telefono.html';
  const full = path.resolve(ROOT, '.' + pathname);
  return full.startsWith(ROOT + path.sep) ? full : null;
}
function handler(req, res) {
  if (req.url === '/health') { res.writeHead(200, {'content-type':'application/json','cache-control':'no-store'}); return res.end(JSON.stringify({ok:true,service:'Music Franklin Pro LAN Relay'})); }
  const file = safePath(req.url);
  if (!file) { res.writeHead(400); return res.end('Bad request'); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('Not found'); }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, {'content-type':mime[ext] || 'application/octet-stream','x-content-type-options':'nosniff','cache-control': ext === '.html' ? 'no-cache' : 'public, max-age=3600'});
    fs.createReadStream(file).pipe(res);
  });
}
let server;
if (process.env.TLS_KEY && process.env.TLS_CERT) {
  server = https.createServer({key:fs.readFileSync(process.env.TLS_KEY),cert:fs.readFileSync(process.env.TLS_CERT)}, handler);
} else server = http.createServer(handler);
const wss = new WebSocketServer({ noServer:true, maxPayload:MAX_PAYLOAD, perMessageDeflate:false });
server.on('upgrade', (req, socket, head) => {
  if (req.url.split('?')[0] !== '/sync') { socket.destroy(); return; }
  if (TOKEN) {
    const url = new URL(req.url, 'http://local');
    const supplied = url.searchParams.get('token') || '';
    const a = Buffer.from(supplied), b = Buffer.from(TOKEN);
    if (a.length !== b.length || !crypto.timingSafeEqual(a,b)) { socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n'); socket.destroy(); return; }
  }
  wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req));
});
function broadcast(data, except) {
  const raw = JSON.stringify(data);
  for (const client of wss.clients) if (client !== except && client.readyState === WebSocket.OPEN) client.send(raw);
}
wss.on('connection', ws => {
  ws.isAlive = true; ws.on('pong', () => ws.isAlive = true);
  ws.send(JSON.stringify({type:'snapshot',payload:state}));
  ws.on('message', raw => {
    let msg; try { msg = JSON.parse(raw.toString()); } catch (_) { return; }
    if (!msg || typeof msg.type !== 'string' || msg.type.length > 40 || msg.type === 'snapshot') return;
    const allowed = new Set(['hello','command','status','library','streamVolume','presence','rtc-offer','rtc-answer','rtc-ice-tv','rtc-ice-phone']);
    if (!allowed.has(msg.type)) return;
    if (['status','library','streamVolume','presence'].includes(msg.type)) state[msg.type] = msg.payload;
    broadcast({type:msg.type,payload:msg.payload,clientId:String(msg.clientId || '').slice(0,80),timestamp:Number(msg.timestamp)||Date.now()}, ws);
  });
});
const heartbeat = setInterval(() => { for (const ws of wss.clients) { if (!ws.isAlive) { ws.terminate(); continue; } ws.isAlive = false; ws.ping(); } }, 30000);
wss.on('close', () => clearInterval(heartbeat));
server.listen(PORT, '0.0.0.0', () => console.log(`Music Franklin Pro LAN: ${process.env.TLS_KEY ? 'https' : 'http'}://0.0.0.0:${PORT}  (WS /sync)`));
