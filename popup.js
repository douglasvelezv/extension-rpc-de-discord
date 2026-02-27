// popup.js - Discord Rich Presence Manager

let isConnected = false;
let selectedStatus = 'online';
let selectedTimestamp = 'none';
let liveTimer = null;

// Elements
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const inputToken = document.getElementById('inputToken');
const btnConnect = document.getElementById('btnConnect');
const btnDisconnect = document.getElementById('btnDisconnect');
const btnUpdate = document.getElementById('btnUpdate');
const btnClear = document.getElementById('btnClear');
const btnSave = document.getElementById('btnSave');
const previewCard = document.getElementById('previewCard');
const toast = document.getElementById('toast');

// ── Toast ──
function showToast(msg, color, dur = 2500) {
  toast.textContent = msg;
  toast.style.background = color || '#23a55a';
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), dur);
}

// ── Status UI ──
function setConnected(connected, user) {
  isConnected = connected;
  if (connected) {
    statusDot.className = 'status-dot connected';
    statusText.textContent = user ? user.username : 'Conectado';
    btnConnect.style.display = 'none';
    btnDisconnect.style.display = 'block';
    btnUpdate.disabled = false;
  } else {
    statusDot.className = 'status-dot';
    statusText.textContent = 'Desconectado';
    btnConnect.style.display = 'block';
    btnDisconnect.style.display = 'none';
    btnUpdate.disabled = false;
  }
}

function setConnecting() {
  statusDot.className = 'status-dot connecting';
  statusText.textContent = 'Conectando...';
  btnConnect.disabled = true;
}

// ── Get form values ──
function getPresence() {
  return {
    appName: document.getElementById('appName').value.trim() || 'Discord',
    appId: document.getElementById('appId').value.trim(),
    details: document.getElementById('details').value.trim(),
    state: document.getElementById('state').value.trim(),
    partySize: document.getElementById('partySize').value,
    partyMax: document.getElementById('partyMax').value,
    timestamp: selectedTimestamp,
    customTimestamp: document.getElementById('customTimestamp').value,
    largeImageKey: document.getElementById('largeImageKey').value.trim(),
    largeImageText: document.getElementById('largeImageText').value.trim(),
    smallImageKey: document.getElementById('smallImageKey').value.trim(),
    smallImageText: document.getElementById('smallImageText').value.trim(),
    button1Text: document.getElementById('button1Text').value.trim(),
    button1Url: document.getElementById('button1Url').value.trim(),
    button2Text: document.getElementById('button2Text').value.trim(),
    button2Url: document.getElementById('button2Url').value.trim(),
    status: selectedStatus,
  };
}

// ── Live Preview ──
function updatePreview() {
  const p = getPresence();
  const hasContent = p.appName || p.details || p.state;
  if (!hasContent) {
    previewCard.innerHTML = '<div class="preview-empty" style="width:100%">Completa el formulario para ver la vista previa</div>';
    return;
  }

  // Large image
  let largeImgHtml = '';
  if (p.largeImageKey) {
    const isUrl = p.largeImageKey.startsWith('http');
    largeImgHtml = isUrl
      ? `<img src="${p.largeImageKey}" onerror="this.parentElement.innerHTML='🎮'">`
      : `<span style="font-size:22px">${getEmojiForKey(p.largeImageKey)}</span>`;
  } else {
    largeImgHtml = `<span style="font-size:22px">${getEmojiForName(p.appName)}</span>`;
  }

  let smallImgHtml = '';
  if (p.smallImageKey) {
    const isUrl2 = p.smallImageKey.startsWith('http');
    smallImgHtml = `<div class="preview-small">${isUrl2 ? `<img src="${p.smallImageKey}">` : getEmojiForKey(p.smallImageKey)}</div>`;
  }

  // Time display
  let timeHtml = '';
  if (p.timestamp === 'since_start') {
    timeHtml = `<div class="preview-time">00:00 transcurrido</div>`;
  } else if (p.timestamp === 'local_time') {
    const now = new Date();
    timeHtml = `<div class="preview-time">${now.toLocaleTimeString('es')} hora local</div>`;
  } else if (p.timestamp === 'custom' && p.customTimestamp) {
    const d = new Date(p.customTimestamp);
    timeHtml = `<div class="preview-time">${d.toLocaleString('es')}</div>`;
  }

  // Party
  let partyHtml = '';
  if (p.partySize && p.partyMax) partyHtml = ` (${p.partySize} de ${p.partyMax})`;

  // Buttons
  let btnsHtml = '';
  if (p.button1Text) btnsHtml += `<div class="preview-btn">${p.button1Text}</div>`;
  if (p.button2Text) btnsHtml += `<div class="preview-btn">${p.button2Text}</div>`;

  previewCard.innerHTML = `
    <div class="preview-img">
      ${largeImgHtml}
      ${smallImgHtml}
    </div>
    <div class="preview-info">
      <div class="preview-name">${escHtml(p.appName)}</div>
      ${p.details ? `<div class="preview-details">${escHtml(p.details)}</div>` : ''}
      ${p.state ? `<div class="preview-state">${escHtml(p.state)}${partyHtml}</div>` : ''}
      ${timeHtml}
      ${btnsHtml ? `<div class="preview-btns">${btnsHtml}</div>` : ''}
    </div>
  `;
}

function getEmojiForName(name) {
  const n = (name || '').toLowerCase();
  if (n.includes('minecraft')) return '⛏️';
  if (n.includes('code') || n.includes('vs') || n.includes('coding')) return '💻';
  if (n.includes('music') || n.includes('spotify')) return '🎵';
  if (n.includes('youtube')) return '▶️';
  if (n.includes('netflix') || n.includes('movie')) return '🎬';
  if (n.includes('study') || n.includes('estudi')) return '📚';
  if (n.includes('game') || n.includes('juego')) return '🎮';
  return '🎮';
}

function getEmojiForKey(key) {
  if (key === 'avatar') return '👤';
  return '🖼️';
}

function escHtml(s) { return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

// ── Listen to all inputs for live preview ──
document.querySelectorAll('input[type="text"], input[type="number"], select').forEach(el => {
  el.addEventListener('input', updatePreview);
});

// ── Timestamp selection ──
document.querySelectorAll('input[name="timestamp"]').forEach(radio => {
  radio.addEventListener('change', function() {
    selectedTimestamp = this.value;
    document.querySelectorAll('.radio-opt').forEach(l => l.classList.remove('selected'));
    document.getElementById('ts-' + this.value).classList.add('selected');
    document.getElementById('customTimestampWrap').style.display = this.value === 'custom' ? 'block' : 'none';
    updatePreview();
  });
});

// ── Status buttons ──
document.querySelectorAll('.status-btn').forEach(btn => {
  btn.addEventListener('click', function() {
    selectedStatus = this.dataset.status;
    document.querySelectorAll('.status-btn').forEach(b => {
      b.className = 'status-btn';
    });
    this.classList.add('active-' + selectedStatus);
    updatePreview();
  });
});

// ── Presets ──
const PRESETS = {
  gaming: { appName:'Gaming', details:'Jugando un juego', state:'Nivel 42', largeImageKey:'', largeImageText:'', button1Text:'Mi servidor', button1Url:'https://discord.gg/' },
  music: { appName:'Spotify', details:'Escuchando música', state:'Lo-fi Hip Hop Radio', largeImageKey:'', largeImageText:'Álbum' },
  coding: { appName:'Visual Studio Code', details:'Escribiendo código', state:'main.py', largeImageKey:'', largeImageText:'VS Code' },
  watching: { appName:'Netflix', details:'Viendo una serie', state:'Temporada 1 - Episodio 3', largeImageKey:'', largeImageText:'Netflix' },
  studying: { appName:'Estudiando', details:'Concentrado en clase', state:'Matemáticas', largeImageKey:'', largeImageText:'📚' },
  clear: null
};

document.querySelectorAll('.preset-btn').forEach(btn => {
  btn.addEventListener('click', function() {
    const key = this.dataset.preset;
    if (key === 'clear') { clearForm(); return; }
    const preset = PRESETS[key];
    if (!preset) return;
    Object.entries(preset).forEach(([k, v]) => {
      const el = document.getElementById(k);
      if (el) el.value = v;
    });
    updatePreview();
  });
});

function clearForm() {
  ['appName','appId','details','state','partySize','partyMax',
   'largeImageKey','largeImageText','smallImageKey','smallImageText',
   'button1Text','button1Url','button2Text','button2Url'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  updatePreview();
}

// ── Save / Load preset ──
btnSave.addEventListener('click', async function() {
  const p = getPresence();
  await chrome.storage.local.set({ savedPresence: p });
  showToast('💾 Guardado localmente', '#f0b132');
});

async function loadSaved() {
  const data = await chrome.storage.local.get('savedPresence');
  if (!data.savedPresence) return;
  const p = data.savedPresence;
  const fields = ['appName','appId','details','state','partySize','partyMax',
    'largeImageKey','largeImageText','smallImageKey','smallImageText',
    'button1Text','button1Url','button2Text','button2Url'];
  fields.forEach(id => { const el = document.getElementById(id); if (el && p[id]) el.value = p[id]; });
  if (p.timestamp) {
    selectedTimestamp = p.timestamp;
    const radio = document.querySelector(`input[name="timestamp"][value="${p.timestamp}"]`);
    if (radio) { radio.checked = true; radio.dispatchEvent(new Event('change')); }
  }
  if (p.status) {
    selectedStatus = p.status;
    document.querySelectorAll('.status-btn').forEach(b => b.className = 'status-btn');
    const sb = document.getElementById('sb-' + p.status);
    if (sb) sb.classList.add('active-' + p.status);
  }
  updatePreview();
}

// ── Get tab and send message ──
async function getDiscordTab() {
  const tabs = await chrome.tabs.query({});
  return tabs.find(t => t.url && t.url.includes('discord.com'));
}

async function injectAndGetToken(tabId) {
  try { await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] }); } catch(e) {}
  await new Promise(r => setTimeout(r, 400));
  return new Promise((resolve) => {
    const timeout = setTimeout(() => resolve(null), 3000);
    chrome.tabs.sendMessage(tabId, { action: 'getToken' }, (res) => {
      clearTimeout(timeout);
      resolve(res?.token || null);
    });
  });
}

async function sendToContent(tabId, msg) {
  return new Promise((resolve) => {
    const timeout = setTimeout(() => resolve({ success: false, error: 'Timeout' }), 5000);
    chrome.tabs.sendMessage(tabId, msg, (res) => {
      clearTimeout(timeout);
      resolve(res || { success: false, error: 'Sin respuesta' });
    });
  });
}

// ── Connect ──
btnConnect.addEventListener('click', async function() {
  setConnecting();
  try {
    const tab = await getDiscordTab();
    if (!tab) {
      setConnected(false);
      showToast('⚠️ Abre Discord Web primero', '#ed4245');
      return;
    }

    let token = inputToken.value.trim();
    if (!token) token = await injectAndGetToken(tab.id);
    if (!token) {
      setConnected(false);
      showToast('❌ No se encontró token. Pégalo manualmente.', '#ed4245');
      return;
    }

    inputToken.value = token.substring(0,10) + '••••••••••••••';
    const result = await sendToContent(tab.id, { action: 'connect', token });
    if (result.success) {
      showToast('🔗 Conectando al gateway...', '#5865f2');
      // La confirmación llega via chrome.runtime.onMessage (gateway_connected)
      setTimeout(() => {
        if (!isConnected) {
          setConnected(false);
          showToast('⚠️ No se confirmó conexión. Intenta de nuevo.', '#f0b132');
        }
      }, 8000);
    } else {
      setConnected(false);
      showToast('❌ ' + (result.error || 'Error al conectar'), '#ed4245');
    }
  } catch(err) {
    setConnected(false);
    showToast('❌ Error: ' + err.message, '#ed4245');
    btnConnect.disabled = false;
  }
});

// ── Disconnect ──
btnDisconnect.addEventListener('click', async function() {
  const tab = await getDiscordTab();
  if (tab) await sendToContent(tab.id, { action: 'disconnect' });
  setConnected(false);
  showToast('🔌 Desconectado', '#ed4245');
});

// ── Update Presence ──
btnUpdate.addEventListener('click', async function() {
  if (!isConnected) {
    showToast('⚠️ Conecta primero con el botón "Conectar"', '#f0b132');
    return;
  }
  const presence = getPresence();
  if (!presence.appName) {
    showToast('⚠️ Escribe el nombre de la actividad', '#f0b132');
    return;
  }
  const tab = await getDiscordTab();
  if (!tab) { showToast('⚠️ Abre Discord Web', '#ed4245'); return; }

  btnUpdate.textContent = '⏳ Enviando...';
  btnUpdate.disabled = true;

  const result = await sendToContent(tab.id, { action: 'updatePresence', presence });
  if (result.success) {
    showToast('✅ ¡Presencia actualizada!', '#23a55a');
  } else {
    showToast('❌ ' + (result.error || 'Error al actualizar'), '#ed4245');
  }
  btnUpdate.textContent = '▶ Actualizar Presencia';
  btnUpdate.disabled = false;
});

// ── Clear Presence ──
btnClear.addEventListener('click', async function() {
  if (!isConnected) { clearForm(); return; }
  const tab = await getDiscordTab();
  if (tab) {
    await sendToContent(tab.id, { action: 'clearPresence' });
    showToast('🗑️ Presencia eliminada', '#ed4245');
  }
  clearForm();
});

// ── Listen for gateway events ──
chrome.runtime.onMessage.addListener(function(msg) {
  if (msg.type === 'gateway_connected') {
    setConnected(true, msg.user);
    showToast('✅ Conectado como ' + (msg.user?.username || 'usuario'), '#23a55a');
    btnConnect.disabled = false;
  }
  if (msg.type === 'gateway_error') {
    setConnected(false);
    showToast('❌ ' + msg.error, '#ed4245');
    btnConnect.disabled = false;
  }
  if (msg.type === 'gateway_disconnected') {
    setConnected(false);
  }
});

// ── Check initial status ──
async function checkStatus() {
  const tab = await getDiscordTab();
  if (!tab) return;
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
  } catch(e) {}
  await new Promise(r => setTimeout(r, 300));
  chrome.tabs.sendMessage(tab.id, { action: 'getStatus' }, (res) => {
    if (res?.connected) setConnected(true);
  });
}

// ── Init ──
(async function init() {
  await loadSaved();
  await checkStatus();
  updatePreview();

  // Live preview timer (for timestamp)
  setInterval(() => {
    if (selectedTimestamp !== 'none') updatePreview();
  }, 1000);
})();
