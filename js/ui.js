import { spr } from './pixel.js?v=9060d69';
import { sfx } from './sfx.js?v=9060d69';

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

// Reemplaza el contenido sólo si cambió (evita parpadeos y pérdida de foco).
export function patch(el, html) {
  if (!el) return;
  if (el._html === html) return;
  el._html = html;
  el.innerHTML = html;
}

export function $(sel, root = document) {
  return root.querySelector(sel);
}

export function toast(msg, kind = '') {
  // Con una ventana abierta el aviso va dentro de ella: si no, quedaría tapado
  const open = document.querySelector('dialog[open]');
  let box = open ? open.querySelector('.toasts') : document.getElementById('toasts');
  if (!box) {
    box = document.createElement('div');
    box.className = 'toasts';
    open.appendChild(box);
  }
  const t = document.createElement('div');
  t.className = `toast ${kind}`;
  t.textContent = msg;
  box.appendChild(t);
  setTimeout(() => t.remove(), 2800);
}

// Aviso propio con dos botones (en lugar del confirm() del navegador).
// Devuelve true si aceptó; false si canceló, pulsó Escape o tocó fuera.
// Con cancel vacío es sólo un aviso, con un botón. code: texto grande que se puede seleccionar. extra: HTML propio.
export function ask({ title, text = '', ok = 'Aceptar', cancel = 'Cancelar', icon = '', code = '', extra = '', tone = cancel ? 'red' : 'green' }) {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'ask';
    d.setAttribute('aria-labelledby', 'ask-title');
    d.innerHTML = `
      <form method="dialog" class="box shadow">
        ${icon ? spr(icon, 5) : ''}
        <h3 id="ask-title">${esc(title)}</h3>
        ${code ? `<b class="ask-code ${code.length > 8 ? 'long' : ''}">${esc(code)}</b>` : ''}
        ${text ? `<p>${esc(text)}</p>` : ''}
        ${extra}
        <div class="ask-btns ${cancel ? '' : 'one'}">
          ${cancel ? `<button class="btn" value="no" autofocus>${esc(cancel)}</button>` : ''}
          <button class="btn ${tone}" value="si" ${cancel ? '' : 'autofocus'}>${esc(ok)}</button>
        </div>
      </form>`;
    d.addEventListener('click', (e) => {
      if (e.target === d) d.close('no');
    });
    d.addEventListener('close', () => {
      d.remove();
      resolve(d.returnValue === 'si');
    });
    document.body.appendChild(d);
    d.showModal();
  });
}

export function pfp(avatar, scale = 3, { crown = false } = {}) {
  return `<span class="pfp">${crown ? spr('corona', Math.max(1, scale - 1), 'crown') : ''}${spr(avatar, scale)}</span>`;
}

export function playerById(state, id) {
  return state.players.find((p) => p.id === id) || { id, name: '¿?', avatar: 'fantasma', online: false };
}

// Tarjetas de jugadores de la sala (anfitrión primero), con lugares vacíos para invitar.
export function playerCards(s, { min = 4, removable = true } = {}) {
  const ps = s.players.slice().sort((a, b) => (b.id === s.hostId) - (a.id === s.hostId) || (a.joinedAt || 0) - (b.joinedAt || 0));
  const empty = Math.max(0, min - ps.length);
  return (
    ps
      .map(
        (p) => `<div class="pcard ${p.id === s.me ? 'me' : ''} ${p.online ? '' : 'off'} ${p.bot ? 'is-bot' : ''}">
          ${spr(p.avatar, 4)}
          <span class="pname">${esc(p.name)}${p.id === s.me ? ' <small>(tú)</small>' : ''}</span>
          ${p.id === s.hostId ? '<span class="ptag">Anfitrión</span>' : p.bot ? '<span class="ptag bot">Bot</span>' : p.online ? '' : '<span class="ptag off">Desconectado</span>'}
          ${p.bot && s.me === s.hostId && removable ? `<button class="pcard-x" data-rmbot="${esc(p.id)}" aria-label="Quitar a ${esc(p.name)}" title="Quitar">×</button>` : ''}
        </div>`,
      )
      .join('') + '<button type="button" class="pcard empty" data-invite><span>Invita a alguien</span></button>'.repeat(empty)
  );
}

export function onlineLabel(s) {
  const on = s.players.filter((p) => p.online && !p.bot).length;
  const bots = s.players.filter((p) => p.bot).length;
  return `${on} conectad${on === 1 ? 'o' : 'os'}${bots ? ` + ${bots} bot${bots === 1 ? '' : 's'}` : ''}`;
}

// Botón para agregar un bot (sólo el anfitrión, mientras haya lugar).
export function botButton(s, max) {
  if (s.me !== s.hostId) return '';
  const seated = s.players.filter((p) => p.online).length;
  return seated >= max
    ? `<p class="small muted center">La mesa está llena (${max}).</p>`
    : `<button class="btn small block" data-addbot>${spr('robot', 2)} Agregar bot</button>`;
}

// Clics de "Agregar bot" y de la × para quitarlo.
export function wireBots(el, api) {
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-addbot]')) {
      sfx.join();
      api.game('addBot');
    }
    const rm = e.target.closest('[data-rmbot]');
    if (rm) {
      sfx.click();
      api.game('removeBot', { id: rm.dataset.rmbot });
    }
  });
}
