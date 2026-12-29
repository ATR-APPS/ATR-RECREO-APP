// Menú previo, igual para todos los juegos: tarjeta del juego, ajustes como tarjetas,
// jugadores y botón de empezar. Cada juego sólo dice qué ajustes tiene.
import { spr } from '../pixel.js?v=9060d69';
import { sfx } from '../sfx.js?v=9060d69';
import { esc, patch, playerById, playerCards, onlineLabel, botButton, wireBots } from '../ui.js?v=9060d69';
import { fitWindow, clearFit } from '../fit.js?v=9060d69';
import { GAMES } from './lobby.js?v=9060d69';

const GAP = 8;
const SEATS = 6;
let menu = null;
let laid = '';

// Posición del valor actual; se compara como texto porque puede ser una lista
const indexOf = (o, st) => o.values.findIndex(([v]) => JSON.stringify(v) === JSON.stringify(st[o.key]));

// options: [{ key, label, icon, values: [[valor, texto], …] }]. Con dos valores se ven ambos; con más, flechas.
// see: id de la ventana que abre su botón Ver.
// sheets: [{ id, label, icon, title, html, value, sub }] se abren en una ventana (value: texto
// de su botón; note: dato junto al nombre; sub: línea bajo el título). Las reglas van siempre al final.
// Los lugares salen del max del juego en GAMES: hasta SEATS a la vista y los demás con scroll.
export function mountPrep(el, api, { id, options, sheets = [], rules, bots = 0, need = 1, go, wait, tooMany = '' }) {
  const game = GAMES.find((g) => g.id === id);
  sheets = [...sheets, { id: 'reglas', label: 'Cómo se juega', icon: 'ayuda', title: 'Cómo se juega', html: `<ol class="pp-list one">${rules.map((r) => `<li>${r}</li>`).join('')}</ol>`, value: () => 'Ver las reglas', sub: () => game.name }];
  menu = { options, sheets, seats: Math.min(game.max, SEATS), max: game.max, bots, need, go, wait, tooMany };
  laid = '';
  el.innerHTML = `
    <div class="prep g-${id}">
      <div class="box prep-box">
        <header class="pp-hero">
          <span class="pp-art">${spr(game.icon, 5)}</span>
          <div class="pp-about">
            <h2>${game.name}</h2>
            <p>${game.desc}</p>
            <div class="pp-meta"><span>${game.players}</span>${game.bots ? '<span>Con bots</span>' : ''}</div>
          </div>
          <button type="button" class="pp-change" data-change aria-label="Cambiar juego" hidden><span>Cambiar<i> juego</i></span></button>
        </header>

        <section class="pp-opts ${options.length + sheets.filter((h) => h.value).length < 5 ? 'few' : ''}" aria-label="Ajustes">
          ${options
            .map(
              (o) => `<div class="pp-opt" data-opt="${o.key}">
                <span class="pp-ic">${spr(o.icon, 3)}</span>
                <div class="pp-ctl" role="group" aria-label="${esc(o.label)}">
                  <span class="pp-name">${o.label}${o.see ? `<button type="button" class="pp-see" data-open="${o.see}" aria-label="Ver ${esc(o.label)}">Ver</button>` : ''}</span>
                  ${
                    o.values.length === 2
                      ? `<div class="pp-two">${o.values.map(([, text], i) => `<button type="button" data-pick="${i}">${text}</button>`).join('')}</div>`
                      : `<div class="pp-step"><button type="button" data-step="-1" aria-label="Menos"></button><b aria-live="polite"></b><button type="button" data-step="1" aria-label="Más"></button></div>`
                  }
                </div>
              </div>`,
            )
            .join('')}
          ${sheets
            .filter((h) => h.value)
            .map(
              (h) => `<button type="button" class="pp-opt pp-open" data-open="${h.id}">
                <span class="pp-ic">${spr(h.icon, 3)}</span>
                <span class="pp-ctl"><span class="pp-name">${h.label}${h.note ? `<small data-note="${h.id}"></small>` : ''}</span><span class="pp-val" data-value="${h.id}"></span></span>
              </button>`,
            )
            .join('')}
        </section>

        <section class="pp-players">
          <div class="set-head"><h4>Jugadores</h4><span class="muted small" data-pcount></span></div>
          <div class="lb-seats pp-seats" data-seats><div class="pgrid" data-pgrid></div></div>
          <div class="bot-row" data-bots></div>
        </section>

        <div class="pp-go" data-start></div>
      </div>
      ${sheets
        .map(
          (h) => `<dialog class="ask pp-sheet" data-sheet="${h.id}" aria-label="${esc(h.title)}">
            <div class="box shadow">
              <header class="pp-sheet-head">
                <span class="pp-ic">${spr(h.icon, 3)}</span>
                <div><h3>${h.title}</h3><p data-sub="${h.id}"></p></div>
              </header>
              <div class="pp-sheet-body">${h.html}</div>
              <div class="ask-btns one"><button type="button" class="btn green" data-close autofocus>Listo</button></div>
            </div>
          </dialog>`,
        )
        .join('')}
    </div>`;

  wireBots(el, api);
  // Pasa un ajuste a otro de sus valores; devuelve si cambió
  const change = (box, to) => {
    const o = options.find((x) => x.key === box.dataset.opt);
    const now = indexOf(o, api.state.game.settings);
    const next = to(now);
    if (next === now || !o.values[next]) return false;
    sfx.click();
    api.game('settings', { ...api.state.game.settings, [o.key]: o.values[next][0] });
    return true;
  };
  // Flechas del teclado: izquierda y abajo bajan, derecha y arriba suben
  el.addEventListener('keydown', (e) => {
    const dir = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    const box = dir && e.target.closest('[data-opt]');
    if (!box || !api.isHost()) return;
    e.preventDefault();
    // En Sí / No el orden es el que se ve: izquierda y derecha
    const two = box.querySelector('.pp-two');
    const by = two && /Up|Down/.test(e.key) ? -dir : dir;
    change(box, (now) => now + by);
    (two ? box.querySelector('[aria-pressed="true"]') : box.querySelector(`[data-step="${dir}"]`))?.focus();
  });
  el.addEventListener('click', (e) => {
    const t = e.target;
    const open = t.closest('[data-open]');
    if (open) {
      sfx.pop();
      return el.querySelector(`[data-sheet="${open.dataset.open}"]`).showModal();
    }
    if (t.matches('dialog') || t.closest('[data-close]')) {
      t.closest('dialog').close();
      if (e.detail) document.activeElement?.blur(); // con mouse no se deja marcada la tarjeta
      return;
    }
    if (!api.isHost()) return;
    const step = t.closest('[data-step], [data-pick]');
    if (step) {
      return change(step.closest('[data-opt]'), (now) => (step.dataset.pick ? Number(step.dataset.pick) : now + Number(step.dataset.step)));
    }
    if (t.closest('[data-go]')) {
      sfx.land();
      api.game('start');
    }
    if (t.closest('[data-change]')) api.closeGame();
  });
  fitWindow(layout);
}

export const unmountPrep = clearFit;

export function updatePrep(api) {
  const el = document.getElementById('screen');
  const s = api.state;
  const host = api.isHost();
  const { options, sheets, max, bots, need, go, wait, tooMany } = menu;

  // Se cambian textos y estados sin rehacer los botones, para no perder el foco del teclado
  for (const o of options) {
    const box = el.querySelector(`[data-opt="${o.key}"]`);
    const at = indexOf(o, s.game.settings);
    box.classList.toggle('locked', !host);
    box.querySelectorAll('[data-pick]').forEach((b, i) => {
      b.setAttribute('aria-pressed', String(i === at));
      b.disabled = !host;
    });
    // En el tope se aclara sin "disabled": un botón deshabilitado dejaría de oír el teclado
    box.querySelectorAll('[data-step]').forEach((b) => {
      b.setAttribute('aria-disabled', String(!o.values[at + Number(b.dataset.step)]));
      b.disabled = !host;
    });
    const shown = box.querySelector('.pp-step b');
    if (shown) {
      shown.textContent = o.values[at]?.[1] ?? '';
      // El valor nuevo entra desde el lado de la flecha y ésta da un empujoncito
      const was = Number(shown.dataset.at ?? at);
      if (was !== at) slideValue(box, shown, Math.sign(at - was));
      shown.dataset.at = at;
    }
  }
  for (const h of sheets) {
    if (h.value) patch(el.querySelector(`[data-value="${h.id}"]`), h.value(s.game, host));
    if (h.note) patch(el.querySelector(`[data-note="${h.id}"]`), h.note(s.game));
    patch(el.querySelector(`[data-sub="${h.id}"]`), h.sub(s.game, host));
  }

  const online = s.players.filter((p) => p.online).length;
  const hint = bots && online > bots ? tooMany : '';
  patch(el.querySelector('[data-pcount]'), onlineLabel(s));
  patch(el.querySelector('[data-pgrid]'), playerCards(s, { min: max }));
  patch(el.querySelector('[data-bots]'), bots ? botButton(s, bots) : '');
  el.querySelector('[data-change]').hidden = !host;
  patch(
    el.querySelector('[data-start]'),
    host
      ? `${hint ? `<p>${hint}</p>` : ''}<button class="btn green big block" data-go ${online < need ? 'disabled' : ''}>${go}</button>`
      : `<p>Esperando a que <b>${esc(playerById(s, s.hostId).name)}</b> ${wait}…</p>`,
  );
  const now = [s.players.length, host, hint, el.querySelector('[data-bots]').textContent].join('|');
  if (now !== laid) layout();
  laid = now;
}

function slideValue(box, shown, dir) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  shown.animate([{ translate: `${dir * 18}px 0`, opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 200, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' });
  box.querySelector(`[data-step="${dir}"]`).animate([{ translate: '0 0' }, { translate: `${dir * 5}px 0`, offset: 0.35 }, { translate: '0 0' }], { duration: 220, easing: 'ease-out', pseudoElement: '::before' });
}

// Reparte los lugares en el alto libre; si hay más lugares, scroll dentro de su recuadro.
function layout() {
  const box = document.querySelector('.prep-box');
  if (!box) return;
  const land = document.getElementById('app').classList.contains('fit-land');
  const seats = box.querySelector('[data-seats]');
  const grid = box.querySelector('[data-pgrid]');
  const top = seats.scrollTop;
  box.classList.add('measure'); // sin contar la animación de entrada
  seats.style.height = '';
  const n = menu.seats;
  const wide = !land && seats.clientWidth >= 520;
  const cols = land ? (n === 2 ? 1 : 2) : wide ? n : n === 6 ? 3 : 2;
  const rows = Math.ceil(n / cols);
  const h = land ? Math.min(168, Math.floor((seats.clientHeight - (rows - 1) * GAP) / rows)) : wide ? 100 : 44;
  grid.dataset.mode = h >= (land ? 108 : 100) ? 'l' : h >= 62 ? 'mini' : 'm';
  grid.classList.toggle('one', cols === 1);
  grid.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
  grid.style.gridAutoRows = `${h}px`;
  grid.style.gap = `${GAP}px`;
  seats.style.height = `${rows * h + (rows - 1) * GAP}px`;
  seats.classList.toggle('scrolls', Math.ceil(grid.children.length / cols) > rows);
  fitOptions(box.querySelector('.pp-opts'));
  box.classList.remove('measure');
  seats.scrollTop = top;
}

// Los ajustes se ven por filas completas; si no caben todas, scroll dentro de su sección.
function fitOptions(opts) {
  opts.classList.remove('scrolls');
  opts.style.gridAutoRows = '';
  const css = getComputedStyle(opts);
  const gap = parseFloat(css.rowGap);
  const H = opts.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
  const need = Math.max(...[...opts.querySelectorAll('.pp-ctl')].map((c) => c.offsetHeight));
  const rows = Math.ceil(opts.children.length / 2);
  const shown = Math.min(rows, Math.max(1, Math.floor((H + gap) / (need + gap))));
  if (shown === rows) return;
  opts.classList.add('scrolls');
  opts.style.gridAutoRows = `${(H - (shown - 1) * gap) / shown}px`;
}
