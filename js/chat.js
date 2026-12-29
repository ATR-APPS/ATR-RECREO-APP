// Chat flotante: chat de la sala disponible en cualquier pantalla (lobby y juegos).
// Botón con contador de no leídos, panel con historial, frases rápidas y campo.
// Una pantalla puede mostrar los mensajes nuevos a su manera (globos en la mesa)
// registrando un manejador con setBubbleHandler.
import { spr } from './pixel.js?v=9060d69';
import { sfx } from './sfx.js?v=9060d69';
import { esc, patch, playerById, onlineLabel } from './ui.js?v=9060d69';

const QUICK = ['¡Jajaja!', '¡Uy!', '¡Buena jugada!', '¡Apúrate!', '¡No manches!'];

let box = null;
let api = null;
let open = false;
let unread = 0;
let known = null; // ids ya vistos; null hasta la primera carga (el historial no avisa)
let room = null;
let since = 0; // hora (del servidor) en que entré: lo anterior es historial
let lastSent = 0;
let lastShown; // último mensaje pintado, para avisar si llega otro mientras se lee arriba
let stick = true; // el historial está hasta abajo
let bubbleHandler = null;
let muted = localStorage.getItem('recreo:chatMuted') === '1'; // sin sonido, globos ni avisos

// ¿El chat está silenciado? (los globos de los bots también se callan)
export function isChatMuted() {
  return muted;
}

export function setBubbleHandler(fn) {
  bubbleHandler = fn;
}

export function initChat(theApi) {
  api = theApi;
  box = document.createElement('div');
  box.id = 'chat';
  box.innerHTML = `
    <button type="button" class="chat-fab" data-chat-toggle aria-label="Abrir chat" aria-expanded="false">
      ${spr('globo', 3)}<span class="chat-badge" data-chat-badge hidden></span>
    </button>
    <div class="chat-peek" data-chat-peek></div>
    <div class="chat-shade" data-chat-toggle></div>
    <section class="chat-panel" data-chat-panel hidden aria-label="Chat de la sala">
      <header class="chat-head">
        <div><b>Chat</b><small data-chat-who></small></div>
        <button type="button" class="chat-mute" data-chat-mute></button>
        <button type="button" class="chat-x" data-chat-toggle aria-label="Cerrar chat">✕</button>
      </header>
      <div class="chat-body">
        <div class="chat-log" data-chat-log></div>
        <button type="button" class="chat-new" data-chat-new hidden>Mensajes nuevos</button>
      </div>
      <div class="chat-quick">${QUICK.map((q) => `<button type="button" data-quick="${esc(q)}">${esc(q)}</button>`).join('')}</div>
      <form class="chat-form" data-chat-form autocomplete="off">
        <input name="t" maxlength="140" placeholder="Escribe un mensaje…" aria-label="Mensaje" enterkeyhint="send">
        <button type="submit">Enviar</button>
      </form>
    </section>`;
  document.body.appendChild(box);

  box.addEventListener('click', (e) => {
    if (e.target.closest('[data-chat-toggle]')) return setOpen(!open);
    if (e.target.closest('[data-chat-new]')) return toEnd();
    if (e.target.closest('[data-chat-mute]')) return setMuted(!muted);
    const q = e.target.closest('[data-quick]');
    if (q && send(q.dataset.quick)) toEnd();
    if (e.target.closest('[data-chat-peek]')) setOpen(true);
  });
  renderMute();
  box.querySelector('[data-chat-form]').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = e.target.t;
    if (send(input.value)) {
      input.value = '';
      toEnd();
    }
  });
  const log = box.querySelector('[data-chat-log]');
  log.addEventListener('scroll', () => {
    stick = atEnd(log);
    if (stick) box.querySelector('[data-chat-new]').hidden = true;
  }, { passive: true });
  // Con el teclado del celular abierto, el panel sube y se encoge para quedar encima
  const vv = window.visualViewport;
  const fit = () => {
    const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    box.style.setProperty('--kb', `${kb}px`);
    box.style.setProperty('--vh', `${vv.height}px`);
    box.classList.toggle('typing', vv.scale < 1.05 && kb > 120);
    if (open && stick) log.scrollTop = log.scrollHeight;
  };
  if (vv) {
    vv.addEventListener('resize', fit);
    vv.addEventListener('scroll', fit);
    fit();
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && open) setOpen(false);
  });
}

function send(text) {
  const t = String(text || '').trim();
  if (!t) return false;
  const now = Date.now();
  if (now - lastSent < 700) return false; // sin ráfagas
  lastSent = now;
  api.chat(t);
  sfx.click();
  return true;
}

function setMuted(v) {
  muted = v;
  localStorage.setItem('recreo:chatMuted', v ? '1' : '0');
  renderMute();
}

function renderMute() {
  const b = box.querySelector('[data-chat-mute]');
  b.innerHTML = `${spr(muted ? 'mudo' : 'bocina', 3)}`;
  b.ariaLabel = b.title = muted ? 'Activar sonido y globos del chat' : 'Silenciar el chat (sin sonido ni globos)';
  b.setAttribute('aria-pressed', String(muted));
  box.classList.toggle('hush', muted); // no 'muted': esa clase ya existe y lo volvía transparente
}

function setOpen(v) {
  open = v;
  const panel = box.querySelector('[data-chat-panel]');
  panel.hidden = !v;
  box.classList.toggle('open', v);
  const fab = box.querySelector('.chat-fab');
  fab.setAttribute('aria-expanded', String(v));
  fab.setAttribute('aria-label', v ? 'Cerrar chat' : 'Abrir chat');
  if (v) {
    unread = 0;
    patch(box.querySelector('[data-chat-peek]'), '');
    renderLog(true);
    // En celular el teclado tapa media pantalla: sólo se enfoca solo en escritorio.
    if (matchMedia('(pointer: fine)').matches) box.querySelector('[data-chat-form] input').focus();
  }
  renderBadge();
}

function renderBadge() {
  const b = box.querySelector('[data-chat-badge]');
  b.hidden = !unread || open;
  patch(b, unread > 99 ? '99+' : String(unread));
  if (!open) box.querySelector('.chat-fab').setAttribute('aria-label', unread ? `Abrir chat, ${unread} sin leer` : 'Abrir chat');
}

const atEnd = (log) => log.scrollHeight - log.scrollTop - log.clientHeight < 40;

function toEnd() {
  renderLog(true);
}

// Un globo por mensaje; los seguidos de la misma persona van juntos, con su nombre una vez.
function logHTML(s) {
  const msgs = s.chat || [];
  if (!msgs.length) return `<div class="empty">${spr('globo', 4)}<b>Aún no hay mensajes</b><span>Escribe algo o toca una frase para saludar.</span></div>`;
  return msgs
    .map((m, i) => {
      const p = playerById(s, m.pid);
      const mine = m.pid === s.me;
      const first = msgs[i - 1]?.pid !== m.pid;
      return `<div class="m ${mine ? 'mine' : ''} ${first ? 'first' : ''}">${mine ? '' : `<i>${first ? spr(p.avatar, 2) : ''}</i>`}<p>${first && !mine ? `<b>${esc(p.name)}</b>` : ''}${esc(m.text)}</p></div>`;
    })
    .join('');
}

function renderLog(force = false) {
  const log = box.querySelector('[data-chat-log]');
  const s = api.state;
  const last = s.chat?.at(-1)?.id;
  const end = force || atEnd(log);
  if (!end && last !== lastShown) box.querySelector('[data-chat-new]').hidden = false;
  lastShown = last;
  patch(log, logHTML(s));
  patch(box.querySelector('[data-chat-who]'), onlineLabel(s));
  stick = end;
  if (end) {
    log.scrollTop = log.scrollHeight;
    box.querySelector('[data-chat-new]').hidden = true;
  }
}

export function updateChat() {
  if (!box) return;
  const s = api.state;
  box.hidden = !s;
  if (!s) {
    if (open) setOpen(false);
    known = null;
    room = null;
    return;
  }
  if (s.code !== room) {
    room = s.code;
    known = null;
    unread = 0;
    since = api.serverNow() - 5000;
  }
  const msgs = s.chat || [];
  if (known === null) {
    known = new Set(msgs.map((m) => m.id));
  } else {
    // El historial puede llegar después de entrar: sólo avisan los mensajes recientes.
    const fresh = msgs.filter((m) => !known.has(m.id));
    fresh.forEach((m) => known.add(m.id));
    for (const m of fresh.filter((m) => !m.at || m.at >= since)) {
      const mine = m.pid === s.me;
      // Silenciado: sólo cuenta en el numerito (mis propios globos sí salen).
      const shown = (!muted || mine) && bubbleHandler?.(m) === true;
      if (mine) continue;
      if (!open) {
        unread++;
        if (!muted) hop();
        if (!shown && !muted) peek(m);
      }
      if (!muted) sfx.tick();
    }
  }
  if (open) renderLog();
  renderBadge();
}

// El botón brinca con cada mensaje que llega.
function hop() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  box.querySelector('.chat-fab').animate(
    [{ translate: '0 0' }, { translate: '0 -12px', rotate: '-7deg' }, { translate: '0 0', rotate: '6deg' }, { translate: '0 -6px', rotate: '-3deg' }, { translate: '0 0', rotate: '0deg' }],
    { duration: 620, easing: 'ease-out' },
  );
}

// Vista previa junto al botón cuando la pantalla no muestra globos propios.
function peek(m) {
  const p = playerById(api.state, m.pid);
  const el = box.querySelector('[data-chat-peek]');
  el.innerHTML = `<div class="chat-peek-msg">${spr(p.avatar, 2)}<span><b>${esc(p.name)}:</b> ${esc(m.text)}</span></div>`;
  clearTimeout(el._t);
  el._t = setTimeout(() => (el.innerHTML = ''), 4000);
}
