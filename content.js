// content.js - Obtiene token y gestiona presencia via Discord gateway WebSocket

(function() {
  let gatewayWs = null;
  let heartbeatInterval = null;
  let sessionId = null;
  let seq = null;
  let currentToken = null;
  let isConnected = false;

  function getToken() {
    try {
      const t = localStorage.getItem('token');
      if (t) return t.replace(/"/g, '');
    } catch(e) {}
    return null;
  }

  // Obtener token desde webpack modules si localStorage falla
  function getTokenFromWebpack() {
    try {
      const chunkKey = Object.keys(window).find(k => k.startsWith('webpackChunk') && Array.isArray(window[k]));
      if (!chunkKey) return null;
      const chunk = window[chunkKey];
      let _req;
      try { chunk.push([[Math.random()], {}, r => { _req = r; }]); chunk.pop(); } catch(e) {}
      if (!_req?.c) return null;
      for (const mod of Object.values(_req.c)) {
        const tryGet = obj => {
          if (obj && typeof obj.getToken === 'function') {
            try { const t = obj.getToken(); if (t) return t; } catch(e) {}
          }
        };
        let r = tryGet(mod?.exports) || tryGet(mod?.exports?.default);
        if (r) return r;
      }
    } catch(e) {}
    return null;
  }

  // Actualizar presencia via gateway WebSocket de Discord
  function updatePresence(presence) {
    if (!gatewayWs || gatewayWs.readyState !== WebSocket.OPEN) {
      return { success: false, error: 'No conectado al gateway. Usa Conectar primero.' };
    }

    const activity = buildActivity(presence);
    const payload = {
      op: 3,
      d: {
        since: presence.timestamp === 'since_start' ? Date.now() : null,
        activities: [activity],
        status: presence.status || 'online',
        afk: false
      }
    };

    gatewayWs.send(JSON.stringify(payload));
    return { success: true };
  }

  function clearPresence() {
    if (!gatewayWs || gatewayWs.readyState !== WebSocket.OPEN) {
      return { success: false, error: 'No conectado.' };
    }
    const payload = {
      op: 3,
      d: { since: null, activities: [], status: 'online', afk: false }
    };
    gatewayWs.send(JSON.stringify(payload));
    return { success: true };
  }

  function buildActivity(p) {
    const activity = {
      name: p.appName || 'Discord',
      type: 0,
      application_id: p.appId || undefined,
    };

    if (p.details) activity.details = p.details;
    if (p.state) activity.state = p.state;

    // Timestamps
    if (p.timestamp === 'since_start') {
      activity.timestamps = { start: Math.floor(Date.now() / 1000) };
    } else if (p.timestamp === 'local_time') {
      const now = new Date();
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      activity.timestamps = { start: Math.floor(startOfDay.getTime() / 1000) };
    } else if (p.timestamp === 'custom' && p.customTimestamp) {
      activity.timestamps = { start: Math.floor(new Date(p.customTimestamp).getTime() / 1000) };
    }

    // Party
    if (p.partySize && p.partyMax) {
      activity.party = { size: [parseInt(p.partySize), parseInt(p.partyMax)] };
    }

    // Assets (images)
    if (p.largeImageKey || p.smallImageKey) {
      activity.assets = {};
      if (p.largeImageKey) {
        activity.assets.large_image = p.largeImageKey;
        if (p.largeImageText) activity.assets.large_text = p.largeImageText;
      }
      if (p.smallImageKey) {
        activity.assets.small_image = p.smallImageKey;
        if (p.smallImageText) activity.assets.small_text = p.smallImageText;
      }
    }

    // Buttons
    const buttons = [];
    if (p.button1Text && p.button1Url) buttons.push({ label: p.button1Text, url: p.button1Url });
    if (p.button2Text && p.button2Url) buttons.push({ label: p.button2Text, url: p.button2Url });
    if (buttons.length) activity.buttons = buttons;

    return activity;
  }

  function connectGateway(token) {
    if (gatewayWs) {
      try { gatewayWs.close(); } catch(e) {}
    }
    if (heartbeatInterval) clearInterval(heartbeatInterval);

    currentToken = token;
    const ws = new WebSocket('wss://gateway.discord.gg/?v=10&encoding=json');
    gatewayWs = ws;

    ws.onopen = () => {};

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        seq = data.s || seq;

        if (data.op === 10) {
          // Hello - start heartbeat
          const interval = data.d.heartbeat_interval;
          heartbeatInterval = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ op: 1, d: seq }));
            }
          }, interval);

          // Identify
          ws.send(JSON.stringify({
            op: 2,
            d: {
              token: token,
              properties: { os: 'Android', browser: 'Discord Android', device: 'Android' },
              presence: { status: 'online', afk: false, activities: [], since: 0 },
              intents: 0
            }
          }));
        }

        if (data.op === 0 && data.t === 'READY') {
          isConnected = true;
          sessionId = data.d.session_id;
          chrome.runtime.sendMessage({ type: 'gateway_connected', user: data.d.user });
        }

        if (data.op === 9) {
          // Invalid session
          isConnected = false;
          chrome.runtime.sendMessage({ type: 'gateway_error', error: 'Sesión inválida. Intenta reconectar.' });
        }

      } catch(e) {}
    };

    ws.onerror = () => {
      isConnected = false;
      chrome.runtime.sendMessage({ type: 'gateway_error', error: 'Error de conexión al gateway.' });
    };

    ws.onclose = () => {
      isConnected = false;
      if (heartbeatInterval) clearInterval(heartbeatInterval);
      chrome.runtime.sendMessage({ type: 'gateway_disconnected' });
    };

    return { success: true };
  }

  function disconnectGateway() {
    if (heartbeatInterval) clearInterval(heartbeatInterval);
    if (gatewayWs) {
      try { gatewayWs.close(1000); } catch(e) {}
      gatewayWs = null;
    }
    isConnected = false;
    return { success: true };
  }

  // Message listener
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    switch(request.action) {
      case 'getToken': {
        const t = getToken() || getTokenFromWebpack();
        sendResponse({ token: t });
        break;
      }
      case 'connect': {
        const token = request.token || getToken() || getTokenFromWebpack();
        if (!token) { sendResponse({ success: false, error: 'No se encontró el token.' }); break; }
        const r = connectGateway(token);
        sendResponse(r);
        break;
      }
      case 'disconnect': {
        sendResponse(disconnectGateway());
        break;
      }
      case 'updatePresence': {
        const r2 = updatePresence(request.presence);
        sendResponse(r2);
        break;
      }
      case 'clearPresence': {
        sendResponse(clearPresence());
        break;
      }
      case 'getStatus': {
        sendResponse({ connected: isConnected, hasWs: !!gatewayWs });
        break;
      }
    }
    return true;
  });

  window.__drpm = { ready: true };
})();
