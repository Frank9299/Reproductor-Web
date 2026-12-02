/* Local LAN state/control bridge. The server relays state; WebRTC remains the audio transport. */
(function (global) {
  'use strict';
  if (global.FranklinLAN) return;
  var socket = null, connected = false, retry = 1000, retryTimer = null, clientId = 'mfp-' + Math.random().toString(36).slice(2);
  var listeners = new Set(), pending = [], last = {};
  function endpoint() {
    var custom = '';
    try { custom = localStorage.getItem('franklin_local_server') || ''; } catch (_) {}
    var token=''; try{token=localStorage.getItem('franklin_lan_token')||'';}catch(_){}
    if (custom) return custom.replace(/\/$/, '') + '/sync' + (token?'?token='+encodeURIComponent(token):'');
    if (location.port === '8787' || location.hostname === 'localhost' || location.hostname === '127.0.0.1') return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/sync' + (token?'?token='+encodeURIComponent(token):'');
    return '';
  }
  function emit(type, payload) {
    var msg = { type: type, payload: payload, clientId: clientId, timestamp: Date.now() };
    listeners.forEach(function (fn) { try { fn(msg); } catch (e) { console.warn(e); } });
    global.dispatchEvent(new CustomEvent('franklin:lan', { detail: msg }));
  }
  function send(type, payload) {
    var msg = JSON.stringify({ type: type, payload: payload, clientId: clientId, timestamp: Date.now() });
    if (socket && socket.readyState === WebSocket.OPEN) { socket.send(msg); return true; }
    if (pending.length < 100) pending.push(msg);
    return false;
  }
  function connect() {
    var url = endpoint();
    if (!url || !('WebSocket' in global) || socket) return;
    try {
      socket = new WebSocket(url);
      socket.onopen = function () {
        connected = true; retry = 1000;
        global.dispatchEvent(new CustomEvent('franklin:lan-status', { detail: { connected: true } }));
        socket.send(JSON.stringify({ type: 'hello', payload: { role: document.body && document.body.dataset.franklinRole || (document.getElementById('main-audio') ? 'phone' : 'tv') }, clientId: clientId }));
        while (pending.length) socket.send(pending.shift());
      };
      socket.onmessage = function (event) { try { var m = JSON.parse(event.data); if (m.type === 'snapshot') { Object.keys(m.payload || {}).forEach(function (k) { last[k] = m.payload[k]; emit(k, m.payload[k]); }); } else { last[m.type] = m.payload; emit(m.type, m.payload); } } catch (e) { console.warn('LAN: mensaje inválido', e); } };
      socket.onclose = function () { socket = null; connected = false; global.dispatchEvent(new CustomEvent('franklin:lan-status', { detail: { connected: false } })); retryTimer = setTimeout(connect, retry); retry = Math.min(15000, Math.round(retry * 1.7)); };
      socket.onerror = function () { try { socket.close(); } catch (_) {} };
    } catch (_) { socket = null; }
  }
  global.FranklinLAN = { send: send, on: function (fn) { listeners.add(fn); return function () { listeners.delete(fn); }; }, get connected() { return connected; }, get snapshot() { return Object.assign({}, last); }, reconnect: function () { if (socket) { try { socket.close(); } catch (_) {} } else connect(); }, configure: function(){ var current='';try{current=localStorage.getItem('franklin_local_server')||'';}catch(_){} var value=prompt('Dirección segura del servidor local (ej. wss://192.168.1.20:8787). Si abres la app desde el servidor LAN, deja vacío:',current); if(value===null)return; try{if(value.trim())localStorage.setItem('franklin_local_server',value.trim());else localStorage.removeItem('franklin_local_server');var token=prompt('Token LAN (déjalo vacío si no configuraste uno):','');if(token!==null){if(token)localStorage.setItem('franklin_lan_token',token);else localStorage.removeItem('franklin_lan_token');}}catch(_){} if(socket){try{socket.close();}catch(_){}}else connect(); } }; 
  connect();
})(window);
