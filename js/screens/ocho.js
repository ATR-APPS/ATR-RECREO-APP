// Pantallas de "Ocho Loco".
import { spr, confetti } from '../pixel.js?v=9060d69';
import { sfx } from '../sfx.js?v=9060d69';
import { esc, patch, pfp, playerById, toast } from '../ui.js?v=9060d69';
import { mountPrep, updatePrep, unmountPrep } from './prep.js?v=9060d69';
import { COLOR_NAMES } from '../games/ocho-engine.js?v=9060d69';
import { setBubbleHandler, isChatMuted } from '../chat.js?v=9060d69';
import { fitWindow, clearFit } from '../fit.js?v=9060d69';

// La pantalla va escalada (js/fit.js): lo que se mide en pixeles reales se divide entre
// esto antes de usarlo para mover algo dentro de ella.
const zoom = () => Number(document.getElementById('app').style.getPropertyValue('--e')) || 1;

// Las animaciones son parte del juego (avisan qué pasó), así que van siempre.
const calm = () => false;

// Modo ligero: si el aparato es modesto o va lento, se quitan los efectos que se
// repiten solos (rebotes, saltitos) y se vuelan menos cartas. Se decide una vez.
let lite = null;
function checkLite() {
  if (lite !== null) return;
  const weak = (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);
  if (weak) return setLite(true);
  lite = false;
  const t = [];
  const tick = (n) => {
    t.push(n);
    if (t.length < 50) return requestAnimationFrame(tick);
    const d = t.slice(1).map((x, i) => x - t[i]).sort((a, b) => a - b);
    if (d[Math.floor(d.length / 2)] > 24) setLite(true); // menos de ~40 cuadros por segundo
  };
  requestAnimationFrame(tick);
}
function setLite(v) {
  lite = v;
  document.documentElement.classList.toggle('lite', v);
}

// Al terminar la mano, la mesa se queda un momento para ver la última carta.
const HOLD_MS = 1800;
// El reloj del turno se ve cuando quedan estos segundos o menos.
const CLOCK_SHOW_S = 15;
let hold = { hand: null, until: 0 };

const PHASE_GROUP = { setup: 'setup', playing: 'play', handEnd: 'final', final: 'final' };

export function key(api) {
  const g = api.state.game;
  const grp = PHASE_GROUP[g.phase] || 'setup';
  if (grp === 'final' && active === views.play && views.play.hand === g.hand) {
    if (hold.hand !== g.hand) {
      hold = { hand: g.hand, until: Date.now() + HOLD_MS };
      setTimeout(() => api.rerender?.(), HOLD_MS + 30);
    }
    if (Date.now() < hold.until) return `ocho:play:${g.hand}`;
  }
  return `ocho:${grp}:${grp === 'play' ? g.hand : ''}`;
}

const views = {};
let active = null;

export function mount(el, api) {
  active = views[PHASE_GROUP[api.state.game.phase] || 'setup'];
  active.mount(el, api);
}
export function update(api) {
  active?.update?.(api);
}
export function unmount() {
  active?.unmount?.();
  active = null;
}

// ---------------------------------------------------------------------------
// Cartas
// ---------------------------------------------------------------------------

const CENTER = { S: () => spr('salta', 3), R: () => spr('reversa', 3), W: () => spr('comodin', 3), D: () => '+2', F: () => '+4' };
const CORNER = { S: () => spr('salta', 1), R: () => spr('reversa', 1), W: () => '', D: () => '+2', F: () => '+4' };

export function cardHTML(c, { cls = '', attrs = '', color = null } = {}) {
  const col = c.c || 'w';
  const center = CENTER[c.v] ? CENTER[c.v]() : esc(c.v);
  const corner = CORNER[c.v] ? CORNER[c.v]() : esc(c.v);
  const chosen = !c.c && color ? `<span class="chosen c-${color}"></span>` : '';
  return `<div class="card c-${col} ${cls}" ${attrs}>
    <div class="face">
      <span class="cn tl">${corner}</span>
      <span class="mid ${c.v === 'F' ? 'f4' : ''}">${center}${c.v === 'F' ? spr('comodin', 2) : ''}</span>
      <span class="cn br">${corner}</span>
      ${chosen}
    </div>
  </div>`;
}

const backHTML = (cls = '', attrs = '') => `<div class="card back ${cls}" ${attrs}><div class="face"><span class="logo-mini">8</span></div></div>`;

function describe(ev, s) {
  if (!ev) return '';
  const nm = (id) => (id === s.me ? 'Tú' : esc(playerById(s, id).name));
  const v = ev.card?.v;
  const what = !ev.card
    ? ''
    : v === 'W'
      ? `un comodín (${COLOR_NAMES[ev.color]})`
      : v === 'F'
        ? `un +4 (${COLOR_NAMES[ev.color]})`
        : v === 'D'
          ? `un +2 ${COLOR_NAMES[ev.card.c]}`
          : v === 'S'
            ? `un salta ${COLOR_NAMES[ev.card.c]}`
            : v === 'R'
              ? `una reversa ${COLOR_NAMES[ev.card.c]}`
              : `un ${v} ${COLOR_NAMES[ev.card.c]}`;
  // "Tiraste" / "Beto tiró": sin "Tú" delante, que suena raro en español.
  const say = (id, tu, el) => (id === s.me ? tu : `${nm(id)} ${el}`);
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const n = (k) => (k === 1 ? '1 carta' : `${k} cartas`);
  switch (ev.t) {
    case 'deal':
      return 'Se repartieron las cartas.';
    case 'play':
      return `${cap(say(ev.by, 'tiraste', 'tiró'))} ${what}.${ev.victim ? ` ${cap(say(ev.victim, 'robas', 'roba'))} ${ev.drew}.` : ''}`;
    case 'take':
    case 'draw':
      return `${cap(say(ev.by, 'robaste', 'robó'))} ${n(ev.n)}.`;
    case 'pass':
      return `${cap(say(ev.by, 'pasaste', 'pasó'))}.`;
    case 'last':
      return `${cap(say(ev.by, 'gritaste', 'gritó'))} ¡Última!`;
    case 'caught':
      return `${cap(say(ev.by, 'cachaste', 'cachó'))} a ${ev.target === s.me ? 'ti' : nm(ev.target)} sin gritar: +2 cartas.`;
    case 'timeout': {
      const took = ev.n > 0 ? ` ${ev.by === s.me ? 'robaste' : 'robó'} ${n(ev.n)} y` : '';
      if (ev.off) return `${nm(ev.by)} no está:${took} se le pasó el turno.`;
      return ev.by === s.me ? `Se acabó tu tiempo:${took} pasaste.` : `A ${nm(ev.by)} se le acabó el tiempo:${took} pasó.`;
    }
    case 'takeover':
      return `${nm(ev.by)} se fue: un bot juega en su lugar.`;
    case 'back':
      return ev.by === s.me ? 'Volviste: ya juegas tú otra vez.' : `${nm(ev.by)} volvió y retoma su lugar.`;
    case 'challenge':
      return ev.won
        ? `${cap(say(ev.by, 'desafiaste', 'desafió'))} el +4 y ${ev.by === s.me ? 'ganaste' : 'ganó'}: ${say(ev.target, 'robas', 'roba')} 4.`
        : `${cap(say(ev.by, 'desafiaste', 'desafió'))} el +4 y ${ev.by === s.me ? 'perdiste' : 'perdió'}: ${ev.by === s.me ? 'robas' : 'roba'} 6.`;
    default:
      return '';
  }
}

// ---------------------------------------------------------------------------
// 1. Preparación
// ---------------------------------------------------------------------------

views.setup = {
  mount(el, api) {
    mountPrep(el, api, {
      id: 'ocho',
      bots: 4,
      need: 2,
      go: '¡A repartir!',
      wait: 'reparta',
      tooMany: 'La mesa es de 4: juegan los primeros 4 y los demás miran.',
      options: [
        { key: 'stacking', label: 'Juntar +2 y +4', icon: 'cartas', values: [[true, 'Sí'], [false, 'No']] },
        { key: 'callLast', label: 'Gritar ¡Última!', icon: 'aviso', values: [[true, 'Sí'], [false, 'No']] },
        { key: 'botLevel', label: 'Nivel de los bots', icon: 'robot', values: [['easy', 'Fácil'], ['normal', 'Normal']] },
      ],
      rules: [
        `Cada quien recibe 7 cartas. Tira una del <b>mismo color o número</b> que la de arriba.`,
        `<b>Salta</b> brinca al siguiente, <b>Reversa</b> cambia el sentido y <b>+2</b> hace robar 2.`,
        `El <b>comodín</b> va sobre cualquier carta y eliges el color. El <b>+4</b> también, aunque sólo se vale si no tienes del color que se pide.`,
        `Si te tiran un <b>+4</b> puedes <b>desafiar</b>: si quien lo tiró tenía del color, roba 4 él; si no, robas 6.`,
        `Si no puedes tirar, robas <b>una</b> carta. Si sirve, la puedes tirar; si no, pasa el turno.`,
        `Cuando te quede una carta presiona <b>¡Última!</b>. Si se te olvida y alguien te cacha, robas 2.`,
        `El primero que se queda sin cartas <b>gana</b>.`,
      ],
    });
  },
  update: updatePrep,
  unmount: unmountPrep,
};

// ---------------------------------------------------------------------------
// 2. En juego
// ---------------------------------------------------------------------------

views.play = {
  mount(el, api) {
    this.lastEvent = null;
    this.picking = null;
    this.wasMyTurn = false;
    this.first = true;
    this.hand = api.state.game.hand;
    this.seatEls = new Map();
    this.cardEls = new Map();
    this.goneRects = new Map();
    checkLite();
    el.innerHTML = `
      <div class="prep oc g-ocho">
        <div class="box prep-box">
          <div class="t-wrap">
            <div class="t-felt" data-felt>
              <div class="t-seats" data-seats></div>
              <div class="t-fx" data-fx></div>
              <div class="t-mat">
                <div class="t-slot">
                  <button type="button" class="deck-btn" data-draw aria-label="Robar">
                    <span class="stack">${backHTML()}${backHTML()}${backHTML()}${backHTML()}</span>
                  </button>
                  <span class="t-slot-label">Mazo <b data-deckn></b></span>
                </div>
                <div class="t-slot">
                  <div class="discard">
                    <div class="discard-pile" data-top></div>
                  </div>
                  <span class="t-slot-label">Pila</span>
                </div>
              </div>
              <div class="t-hand" data-hand></div>
            </div>
          </div>
          <div class="oc-side">
            <div class="t-me" data-mebar></div>
            <div class="t-status">
              <div class="t-who" data-who></div>
              <div class="turn-msg" data-turn></div>
              <div class="event" data-event></div>
              <div class="clock-hint" data-clockhint></div>
              <div class="t-hint" data-hint></div>
            </div>
            <div class="t-actions" data-mybtns></div>
          </div>
        </div>
      </div>
      <div data-picker></div>`;

    fitWindow(() => this.layoutHand(el));
    // Reloj del turno: se actualiza solo, sin redibujar la mesa.
    this.api = api;
    this.lastSec = null;
    this.talkK = undefined;
    this.clock = setInterval(() => this.tick(), 250);
    // Los mensajes del chat salen como globo junto a la placa de quien habla.
    setBubbleHandler((m) => this.say(el, m));

    el.addEventListener('click', (e) => {
      const g = api.state.game;
      const pick = e.target.closest('[data-pick]');
      if (pick) {
        sfx.pop();
        api.game('play', { id: this.picking, color: pick.dataset.pick });
        this.picking = null;
        patch(el.querySelector('[data-picker]'), '');
        return;
      }
      if (e.target.closest('[data-cancel]')) {
        this.picking = null;
        patch(el.querySelector('[data-picker]'), '');
        return;
      }
      const card = e.target.closest('[data-card]');
      if (card) {
        const c = g.myHand.find((x) => String(x.i) === card.dataset.card);
        if (!c) return;
        if (!g.myTurn) return toast('Espera tu turno');
        if (!c.ok) {
          sfx.tick();
          return toast(g.pending ? `Responde con +2/+4 o roba ${g.pending}` : g.drawnId != null ? 'Tira la que robaste o pasa' : 'Esa no se puede tirar');
        }
        if (!c.c) {
          this.picking = c.i;
          return this.showPicker(el);
        }
        sfx.pop();
        return api.game('play', { id: c.i });
      }
      if (e.target.closest('[data-draw]')) {
        if (!g.myTurn) return toast('Espera tu turno');
        if (g.drawnId != null) return toast('Ya robaste: tira esa carta o pasa');
        sfx.click();
        return api.game('draw');
      }
      if (e.target.closest('[data-challenge]')) {
        sfx.vote();
        return api.game('challenge');
      }
      if (e.target.closest('[data-pass]')) {
        sfx.click();
        return api.game('pass');
      }
      if (e.target.closest('[data-last]')) {
        sfx.basta();
        return api.game('last');
      }
      const cat = e.target.closest('[data-catch]');
      if (cat) {
        sfx.vote();
        return api.game('catch', { target: cat.dataset.catch });
      }
    });
  },

  unmount() {
    clearFit();
    clearInterval(this.clock);
    setBubbleHandler(null);
  },

  // Muestra los segundos que le quedan al del turno cuando ya va siendo poco.
  tick() {
    const el = document.getElementById('screen');
    if (!el || !this.s) return;
    const g = this.s.game;
    const left = this.turnEndsAt ? Math.max(0, Math.ceil((this.turnEndsAt - this.api.serverNow()) / 1000)) : null;
    const show = left != null && left <= CLOCK_SHOW_S;
    const plate = g.current === this.s.me ? el.querySelector('.t-me .t-plate') : el.querySelector(`.t-seat[data-pid="${g.current}"] .t-plate`);
    for (const c of el.querySelectorAll('.t-clock.on')) if (!plate || !plate.contains(c)) c.classList.remove('on', 'hurry');
    const clock = plate?.querySelector('.t-clock');
    if (clock) {
      clock.classList.toggle('on', show);
      clock.classList.toggle('hurry', show && left <= 5);
      if (show) patch(clock, `${spr('reloj', 1)}${left}`);
    }
    // En mi turno: aviso en el estado y un tic en los últimos 5 segundos.
    const hint = el.querySelector('[data-clockhint]');
    const mineNow = g.myTurn && show;
    if (hint) patch(hint, mineNow ? `Te quedan <b>${left} s</b>: si no juegas, robas y pasas.` : '');
    if (mineNow && left <= 5 && left > 0 && left !== this.lastSec) sfx.tick();
    this.lastSec = left;
  },

  say(el, m) {
    const me = this.s?.me;
    const plate = m.pid === me ? el.querySelector('.t-me .t-plate') : el.querySelector(`.t-seat[data-pid="${m.pid}"] .t-plate`);
    if (!plate) return false;
    plate.querySelector('.t-say')?.remove();
    const b = document.createElement('span');
    b.className = 't-say';
    b.textContent = m.text;
    plate.appendChild(b);
    setTimeout(() => b.remove(), 4500);
    return true;
  },

  showPicker(el) {
    patch(
      el.querySelector('[data-picker]'),
      `<div class="overlay soft"><div class="box oc-pick" role="dialog" aria-label="Elige el color">
        <h3>Elige el color</h3>
        <div class="oc-colors">${['r', 'y', 'g', 'b'].map((c) => `<button type="button" class="btn c-${c}" data-pick="${c}">${COLOR_NAMES[c]}</button>`).join('')}</div>
        <button type="button" class="btn" data-cancel>Cancelar</button>
      </div></div>`,
    );
  },

  // Abanico de mi mano: se encima lo necesario para caber y forma un arco suave.
  layoutHand(el) {
    const wrap = el.querySelector('[data-hand]');
    if (!wrap) return;
    const cards = [...wrap.querySelectorAll('.card')];
    const n = cards.length;
    if (!n) return;
    const cw = cards[0].offsetWidth;
    const W = wrap.clientWidth - 44;
    const step = n > 1 ? Math.min(cw * 0.72, (W - cw) / (n - 1)) : 0;
    const spread = Math.min(3, 24 / n);
    const half = Math.max(1, (n - 1) / 2);
    const arc = Math.min(12, n * 1.5); // cuánto bajan las orillas
    cards.forEach((c, i) => {
      const off = i - (n - 1) / 2;
      const raise = c.classList.contains('ok') ? -10 : 0;
      c.style.marginLeft = i === 0 ? '0px' : `${step - cw}px`;
      c.style.zIndex = String(i + 1);
      c.style.setProperty('--rot', `${off * spread}deg`);
      c.style.setProperty('--lift', `${Math.round((Math.abs(off) / half) ** 1.6 * arc) + raise}px`);
    });
  },

  // ---- Piezas de la mesa que se actualizan sin volver a dibujarse ----------
  syncSeat(seatsEl, s, g, id, pos) {
    const p = playerById(s, id);
    let node = this.seatEls.get(id);
    if (!node) {
      node = document.createElement('div');
      node.dataset.pid = id;
      node.innerHTML = `
        <div class="t-plate">
          <span class="t-av">${spr(p.avatar, 3)}</span>
          <span class="t-info"><span class="t-name">${esc(p.name)}</span><span class="t-count"></span></span>
          <span class="t-turn">Turno</span><span class="t-next">Sigue</span><span class="t-think"><i></i><i></i><i></i></span>
          <span class="t-clock" aria-live="off"></span>
        </div>
        <div class="t-fan"><div class="t-fan-in"></div></div>
        <div class="t-extra"></div>`;
      seatsEl.appendChild(node);
      this.seatEls.set(id, node);
    }
    const n = g.counts[id] ?? 0;
    const cls = `t-seat at-${pos}${id === g.current && g.phase === 'playing' ? ' cur' : ''}${id === this.nextId ? ' next' : ''}${p.online || (g.auto || []).includes(id) ? '' : ' off'}`;
    if (node.className !== cls) node.className = cls;
    patch(node.querySelector('.t-count'), `${n} ${n === 1 ? 'carta' : 'cartas'}`);
    // Abanico: sólo se agregan o quitan reversos, y se reacomoda el giro.
    const fan = node.querySelector('.t-fan-in');
    const shown = Math.min(n, 9);
    while (fan.children.length < shown) fan.appendChild(Object.assign(document.createElement('span'), { className: 'mini-back' }));
    while (fan.children.length > shown) fan.lastElementChild.remove();
    const spread = Math.min(10, 70 / Math.max(shown, 1));
    [...fan.children].forEach((b, j) => b.style.setProperty('--r', `${(j - (shown - 1) / 2) * spread}deg`));
    const last = n === 1 && g.declared.includes(id);
    const forgot = g.exposed === id && g.phase === 'playing';
    const auto = (g.auto || []).includes(id);
    patch(
      node.querySelector('.t-extra'),
      `${auto ? '<span class="otag bot">Bot juega</span>' : ''}${last ? '<span class="otag">¡Última!</span>' : ''}${forgot ? '<span class="otag red">¡No dijo Última!</span>' : ''}`,
    );
  },

  syncMe(el, s, g, me) {
    const box = el.querySelector('[data-mebar]');
    if (!g.inRoster) return patch(box, '<p>Estás mirando esta partida.</p>');
    if (!box.querySelector('.t-plate')) {
      const meP = playerById(s, me);
      box._html = null;
      box.innerHTML = `<div class="t-plate me">
          <span class="t-av">${spr(meP.avatar, 3)}</span>
          <span class="t-info"><span class="t-name">Tú</span><span class="t-count"></span></span>
          <span class="t-turn">Turno</span><span class="t-next">Sigues</span>
          <span class="t-clock" aria-live="off"></span>
        </div><div class="t-extra"></div>`;
    }
    const n = g.myHand.length;
    box.querySelector('.t-plate').classList.toggle('cur', g.myTurn);
    box.querySelector('.t-plate').classList.toggle('next', me === this.nextId);
    patch(box.querySelector('.t-count'), `${n} ${n === 1 ? 'carta' : 'cartas'}`);
    patch(box.querySelector('.t-extra'), n === 1 && g.declared.includes(me) ? '<span class="otag">¡Última!</span>' : '');
  },

  // Mano: cada carta es el mismo elemento mientras siga en la mano. Las que se
  // quedan se deslizan a su nuevo lugar (FLIP) en vez de brincar.
  syncHand(el, handEl, g) {
    const before = new Map();
    for (const [id, c] of this.cardEls) before.set(id, c.getBoundingClientRect());
    const want = new Set(g.myHand.map((c) => c.i));
    this.goneRects = new Map();
    for (const [id, c] of this.cardEls) {
      if (!want.has(id)) {
        this.goneRects.set(id, before.get(id));
        c.remove();
        this.cardEls.delete(id);
      }
    }
    const tpl = document.createElement('template');
    g.myHand.forEach((card) => {
      let c = this.cardEls.get(card.i);
      if (!c) {
        tpl.innerHTML = cardHTML(card, { attrs: `data-card="${card.i}" role="button" tabindex="0"` }).trim();
        c = tpl.content.firstElementChild;
        c.classList.add('enter');
        this.cardEls.set(card.i, c);
      }
      c.classList.toggle('ok', g.myTurn && card.ok);
      c.classList.toggle('no', g.myTurn && !card.ok);
      handEl.appendChild(c); // también reordena
    });
    this.layoutHand(el);
    const z = zoom();
    for (const [id, c] of this.cardEls) {
      const r0 = before.get(id);
      if (!r0) continue;
      const r1 = c.getBoundingClientRect();
      const dx = (r0.left - r1.left) / z;
      const dy = (r0.top - r1.top) / z;
      if (Math.abs(dx) + Math.abs(dy) > 1) {
        c.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.3,1)' });
      }
    }
  },

  // Reparto: los reversos vuelan a cada asiento y mis cartas salen del mazo una por una.
  dealFx(el, g, me, others) {
    const deck = el.querySelector('[data-draw].deck-btn')?.getBoundingClientRect();
    if (!deck) return;
    const many = lite ? 2 : 7;
    const z = zoom();
    others.forEach((id, k) => setTimeout(() => this.flyBacks(deck, this.spotOf(el, id, me), many, 70), k * 60));
    [...el.querySelectorAll('[data-hand] .card')].forEach((c, k) => {
      const r = c.getBoundingClientRect();
      c.animate(
        [
          { translate: `${(deck.left - r.left) / z}px ${(deck.top - r.top) / z}px`, rotate: '-20deg', opacity: 0 },
          { translate: '0 0', rotate: '0deg', opacity: 1 },
        ],
        { duration: 380, delay: 120 + k * 75, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' },
      );
      setTimeout(() => sfx.tick(), 120 + k * 75);
    });
  },

  ring(el) {
    const d = el.querySelector('.discard');
    if (!d || lite) return;
    const r = document.createElement('span');
    r.className = 'pile-ring';
    d.appendChild(r);
    r.addEventListener('animationend', () => r.remove());
  },

  // ---- Animaciones --------------------------------------------------------
  // Origen/destino de una jugada: el asiento del jugador o mi mano.
  spotOf(el, pid, me) {
    const node = pid === me ? el.querySelector('[data-hand]') : el.querySelector(`.t-seat[data-pid="${pid}"] .t-plate`);
    return node?.getBoundingClientRect();
  },

  callout(el, html, cls = '') {
    const fx = el.querySelector('[data-fx]');
    if (!fx) return;
    const w = document.createElement('div');
    w.className = `fx-word ${cls}`;
    w.innerHTML = html;
    fx.appendChild(w);
    setTimeout(() => w.remove(), 1400);
  },

  flyBacks(from, to, n, gap = 110) {
    if (!from || !to || calm()) return;
    const count = Math.min(n, lite ? 2 : 6);
    const z = zoom(); // vuelan fuera de lo escalado: aquí sólo cambia su tamaño
    const x0 = from.left + from.width / 2, y0 = from.top + from.height / 2;
    const x1 = to.left + to.width / 2, y1 = to.top + to.height / 2;
    for (let k = 0; k < count; k++) {
      const b = document.createElement('div');
      b.className = 'fly-back';
      document.body.appendChild(b);
      b.animate(
        [
          { transform: `translate(${x0}px, ${y0}px) translate(-50%, -50%) rotate(0deg) scale(${z})`, opacity: 1 },
          { transform: `translate(${x1}px, ${y1}px) translate(-50%, -50%) rotate(${k % 2 ? 18 : -18}deg) scale(${0.7 * z})`, opacity: 0.15 },
        ],
        { duration: 420, delay: k * gap, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'both' },
      ).onfinish = () => b.remove();
    }
  },

  animateEvent(el, g, me, prevIds) {
    const ev = g.event;
    const z = zoom();
    const deck = el.querySelector('[data-draw].deck-btn')?.getBoundingClientRect();
    if (ev.t === 'play') {
      // La carta vuela desde quien la tiró hasta la pila.
      const top = el.querySelector('.discard-pile .pile-card:last-child');
      const from = (ev.by === me && this.goneRects.get(ev.card.i)) || this.spotOf(el, ev.by, me);
      if (top && from && !calm()) {
        const to = top.getBoundingClientRect();
        const dx = (from.left + from.width / 2 - (to.left + to.width / 2)) / z;
        const dy = (from.top + from.height / 2 - (to.top + to.height / 2)) / z;
        top.animate(
          [
            { translate: `${dx}px ${dy}px`, rotate: `${dx > 0 ? 30 : -30}deg`, scale: 0.75 },
            { translate: '0 0', rotate: '0deg', scale: 1.12, offset: 0.8 },
            { translate: '0 0', rotate: '0deg', scale: 1 },
          ],
          { duration: 380, easing: 'cubic-bezier(.2,.8,.3,1)' },
        );
      }
      setTimeout(() => this.ring(el), 300);
      const v = ev.card.v;
      if (v === 'S') this.callout(el, '¡Salta!', 'c-' + ev.card.c);
      else if (v === 'R') {
        this.callout(el, '¡Reversa!', 'c-' + ev.card.c);
        el.querySelector('.discard')?.animate([{ rotate: '0deg' }, { rotate: '360deg' }], { duration: 550, easing: 'cubic-bezier(.4,0,.2,1)' });
      } else if (v === 'D') this.callout(el, '+2', 'c-' + ev.card.c + ' big');
      else if (v === 'F') {
        this.callout(el, '+4', 'c-w big');
        if (!calm()) el.querySelector('.t-mat')?.animate(
          [{ translate: '0 0' }, { translate: '-8px 3px' }, { translate: '7px -3px' }, { translate: '-4px 2px' }, { translate: '2px -1px' }, { translate: '0 0' }],
          { duration: 420, easing: 'ease-out' },
        );
      } else if (v === 'W') this.callout(el, `¡${COLOR_NAMES[ev.color]}!`, 'c-' + ev.color);
      if (ev.victim && ev.drew) setTimeout(() => this.flyBacks(deck, this.spotOf(el, ev.victim, me), ev.drew), 300);
    } else if (ev.t === 'draw' || ev.t === 'take') {
      const n = ev.n || 0;
      if (ev.t === 'take' && n > 1) this.callout(el, `+${n}`, 'c-w');
      if (ev.by === me) {
        // Mis cartas nuevas salen del mazo y llegan a la mano.
        const fresh = [...el.querySelectorAll('[data-hand] .card')].filter((c) => !prevIds.has(Number(c.dataset.card)));
        fresh.forEach((c, k) => {
          if (!deck || calm()) return;
          const r = c.getBoundingClientRect();
          c.animate(
            [
              { translate: `${(deck.left - r.left) / z}px ${(deck.top - r.top) / z}px`, rotate: '-12deg', opacity: 0.4 },
              { translate: '0 0', rotate: '0deg', opacity: 1 },
            ],
            { duration: 420, delay: k * 90, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' },
          );
        });
      } else this.flyBacks(deck, this.spotOf(el, ev.by, me), n);
    } else if (ev.t === 'win') {
      const top = el.querySelector('.discard-pile .pile-card:last-child');
      const from = (ev.by === me && this.goneRects.get(top ? Number(top.querySelector('.card')?.dataset.card) : -1)) || this.spotOf(el, ev.by, me);
      if (top && from) {
        const to = top.getBoundingClientRect();
        top.animate(
          [
            { translate: `${(from.left + from.width / 2 - (to.left + to.width / 2)) / z}px ${(from.top + from.height / 2 - (to.top + to.height / 2)) / z}px`, scale: 0.75 },
            { translate: '0 0', scale: 1.15, offset: 0.8 },
            { translate: '0 0', scale: 1 },
          ],
          { duration: 380, easing: 'cubic-bezier(.2,.8,.3,1)' },
        );
      }
      setTimeout(() => this.ring(el), 300);
      const who = ev.by === me ? '¡Ganaste!' : `¡Ganó ${esc(playerById(this.s, ev.by)?.name || '')}!`;
      this.callout(el, who, 'turn');
      if (ev.by === me) sfx.fanfare();
      else sfx.land();
    } else if (ev.t === 'challenge') {
      const deck = el.querySelector('[data-draw].deck-btn')?.getBoundingClientRect();
      if (ev.won) {
        this.callout(el, '¡Desafío ganado!<small>Era trampa: roba 4</small>', 'c-g');
        this.flyBacks(deck, this.spotOf(el, ev.target, me), 4);
        sfx.fanfare();
      } else {
        this.callout(el, '¡Desafío perdido!<small>Roba 6</small>', 'c-r');
        this.flyBacks(deck, this.spotOf(el, ev.by, me), 6);
        sfx.lock();
      }
    } else if (ev.t === 'timeout') {
      if (ev.by === me) this.callout(el, '¡Se acabó tu tiempo!', 'c-r');
      if (ev.n > 0 && ev.by !== me) this.flyBacks(deck, this.spotOf(el, ev.by, me), ev.n);
    } else if (ev.t === 'last') {
      this.callout(el, '¡Última!', 'c-y');
    } else if (ev.t === 'caught') {
      this.callout(el, '¡Cachado! +2', 'c-r');
      this.flyBacks(deck, this.spotOf(el, ev.target, me), 2);
    }
  },

  myTurnFx(el, g) {
    this.callout(el, g.pending ? `¡Te toca! <small>Te tiraron +${g.pending}</small>` : '¡Te toca!', 'turn');
    sfx.turn();
    try {
      navigator.vibrate?.([60, 50, 60]);
    } catch {}
    if (document.hidden) {
      const old = document.title;
      let on = true;
      const t = setInterval(() => {
        document.title = on ? '¡Te toca! · Recreo' : old;
        on = !on;
      }, 900);
      const back = () => {
        if (document.hidden) return;
        clearInterval(t);
        document.title = old;
        document.removeEventListener('visibilitychange', back);
      };
      document.addEventListener('visibilitychange', back);
    }
  },

  update(api) {
    const el = document.getElementById('screen');
    const s = api.state;
    const g = s.game;
    const me = s.me;
    this.s = s;

    // Sonidos por lo que acaba de pasar.
    const evKey = JSON.stringify(g.event);
    const fresh = this.lastEvent !== null && evKey !== this.lastEvent && !!g.event;
    const turnStarts = g.myTurn && !this.wasMyTurn;
    if (fresh) {
      const t = g.event.t;
      if (t === 'play') (g.event.card.v === 'D' || g.event.card.v === 'F' ? sfx.basta : sfx.pop)();
      else if (t === 'last') sfx.land();
      else if (t === 'caught') sfx.basta();
      else if (t === 'draw' || t === 'take') sfx.draw();
      else if (t !== 'win') sfx.click();
    }
    this.lastEvent = evKey;
    this.wasMyTurn = g.myTurn;

    // Asientos: yo abajo; los demás, en orden de turno, de izquierda a derecha por arriba.
    const roster = g.roster;
    const mine = roster.indexOf(me);
    const others = mine >= 0 ? [...roster.slice(mine + 1), ...roster.slice(0, mine)] : roster.slice();
    const k = others.length;
    const layout = k === 1 ? ['top'] : k === 2 ? ['left', 'right'] : ['left', 'top', 'right'];
    // Quién sigue después del turno actual (según el sentido).
    const rn = roster.length;
    this.nextId = g.phase === 'playing' && rn > 1 && g.turn != null ? roster[(((g.turn + g.dir) % rn) + rn) % rn] : null;
    if (this.nextId === g.current) this.nextId = null;
    this.turnEndsAt = g.phase === 'playing' ? g.turnEndsAt || null : null;
    const felt = el.querySelector('[data-felt]');
    felt.dataset.n = String(k + (mine >= 0 ? 1 : 0));
    const seatsEl = el.querySelector('[data-seats]');
    others.forEach((id, i) => this.syncSeat(seatsEl, s, g, id, layout[i] || 'top'));
    for (const [id, node] of this.seatEls) {
      if (!others.includes(id)) {
        node.remove();
        this.seatEls.delete(id);
      }
    }

    patch(el.querySelector('[data-deckn]'), String(g.deckCount));
    el.querySelector('[data-draw]').classList.toggle('can', g.myTurn && g.drawnId == null);
    // Pila de descarte: las últimas cartas, cada una con su giro "a mano" (fijo por carta).
    const recent = g.recent?.length ? g.recent : g.top ? [g.top] : [];
    patch(
      el.querySelector('[data-top]'),
      recent
        .map((c, i) => {
          const r = ((c.i * 37) % 31) - 15;
          const x = ((c.i * 53) % 21) - 10;
          const y = ((c.i * 29) % 15) - 7;
          const isTop = i === recent.length - 1;
          return `<div class="pile-card" style="--pr:${isTop ? r / 3 : r}deg;--px:${isTop ? 0 : x}px;--py:${isTop ? 0 : y}px">${cardHTML(c, { cls: 'big', color: isTop ? g.color : null })}</div>`;
        })
        .join(''),
    );
    felt.classList.remove('glow-r', 'glow-y', 'glow-g', 'glow-b');
    if (g.color) felt.classList.add(`glow-${g.color}`);
    el.querySelector('.discard').classList.toggle('rev', g.dir < 0);

    const cur = playerById(s, g.current);
    let msg;
    if (g.phase !== 'playing') msg = g.result?.winner === me ? '<b>¡Ganaste!</b>' : `<b>¡Ganó ${esc(playerById(s, g.result?.winner).name)}!</b>`;
    else if (!g.inRoster) msg = 'Entraste a media mano: juegas en la siguiente.';
    else if (g.myTurn && g.pending && g.canChallenge) msg = `<b>Te tiraron +4.</b> ¿Robas o desafías?`;
    else if (g.myTurn && g.pending) msg = `<b>Te tiraron +${g.pending}.</b> ${g.settings.stacking ? 'Responde con otro o roba.' : ''}`;
    else if (g.myTurn && g.drawnId != null) msg = '<b>Robaste una que sirve.</b> Tírala o pasa.';
    else if (g.myTurn) msg = '<b>¡Te toca!</b>';
    else msg = `Turno de <b>${esc(cur.name)}</b>${g.pending ? ` · debe +${g.pending}` : ''}`;
    patch(el.querySelector('[data-turn]'), msg);
    patch(el.querySelector('[data-who]'), spr((g.phase === 'playing' ? cur : playerById(s, g.result?.winner)).avatar, 4));
    patch(el.querySelector('[data-event]'), describe(g.event, s));
    // Lo que dicen los bots sale como globo (si el chat no está silenciado).
    if (g.talk && g.talk.k !== this.talkK) {
      if (this.talkK !== undefined && !isChatMuted()) setTimeout(() => this.say(el, { pid: g.talk.by, text: g.talk.text }), 500);
      this.talkK = g.talk.k;
    }
    if (this.talkK === undefined) this.talkK = null;

    const n = g.myHand.length;
    const btns = [];
    const exposedOther = g.exposed && g.exposed !== me && g.inRoster && g.phase === 'playing';
    if (exposedOther) btns.push(`<button type="button" class="btn red catch-big" data-catch="${g.exposed}">¡Cáchalo! <small>+2 a ${esc(playerById(s, g.exposed).name)}</small></button>`);
    if (g.myTurn && g.pending && g.canChallenge) btns.push(`<button type="button" class="btn yellow" data-challenge>Desafiar</button>`);
    if (g.myTurn && g.pending) btns.push(`<button type="button" class="btn red" data-draw>Robar ${g.pending}</button>`);
    else if (g.myTurn && g.drawnId == null) btns.push(`<button type="button" class="btn" data-draw>Robar</button>`);
    if (g.myTurn && g.drawnId != null) btns.push(`<button type="button" class="btn" data-pass>Pasar</button>`);
    const mayCall = g.settings.callLast && g.inRoster && !g.declared.includes(me) && (n === 1 || (n === 2 && g.myTurn));
    if (mayCall) btns.push(`<button type="button" class="btn yellow last-btn ${g.exposed === me ? 'alert' : ''}" data-last>¡Última!</button>`);
    patch(el.querySelector('[data-mybtns]'), btns.join(''));

    // Avisos de ¡Última! y del desafío, abajo de los botones.
    let hint = '';
    if (g.exposed === me) hint = '<span class="hint red">Se te olvidó: presiona ¡Última! ya, antes de que te cachen.</span>';
    else if (g.myTurn && g.pending && g.canChallenge) hint = '<span class="hint">Si tenía del color que se pedía, roba 4. Si no, tú robas 6.</span>';
    else if (mayCall && n === 2) hint = '<span class="hint">Presiona <b>¡Última!</b> antes de tirar.</span>';
    else if (exposedOther) hint = `<span class="hint">${esc(playerById(s, g.exposed).name)} no gritó ¡Última!</span>`;
    patch(el.querySelector('[data-hint]'), hint);

    // Letreros cuando alguien queda expuesto (una vez).
    if (g.exposed !== this.lastExposed) {
      if (g.exposed === me) {
        this.callout(el, '¡No dijiste <br>ÚLTIMA!', 'c-r');
        sfx.basta();
      } else if (g.exposed && g.inRoster) {
        this.callout(el, `¡${esc(playerById(s, g.exposed).name)} no dijo<br>ÚLTIMA!`, 'c-r');
        sfx.basta();
      }
      this.lastExposed = g.exposed;
    }

    this.syncMe(el, s, g, me);

    const handEl = el.querySelector('[data-hand]');
    const prevIds = new Set(this.cardEls.keys());
    this.syncHand(el, handEl, g);
    handEl.classList.toggle('my', g.myTurn);
    felt.classList.toggle('my-turn', g.myTurn);
    el.querySelector('.t-wrap')?.classList.toggle('my-turn', g.myTurn);

    this.tick(); // reloj del turno, ya con las placas dibujadas
    if (this.first && g.event?.t === 'deal') this.dealFx(el, g, me, others);
    if (fresh) this.animateEvent(el, g, me, prevIds);
    if (turnStarts) setTimeout(() => this.myTurnFx(el, g), this.first ? 900 : fresh ? 380 : 0);
    this.first = false;

    if (this.picking != null && !g.myTurn) {
      this.picking = null;
      patch(el.querySelector('[data-picker]'), '');
    }
  },
};

// ---------------------------------------------------------------------------
// 3. Final
// ---------------------------------------------------------------------------

const cardsN = (n) => `${n} ${n === 1 ? 'carta' : 'cartas'}`;

views.final = {
  mount(el, api) {
    const s = api.state;
    const g = s.game;
    const w = playerById(s, g.result.winner);
    const mine = g.result.winner === s.me;
    // Del que se quedó con menos cartas al que se quedó con más
    const rest = Object.entries(g.result.left || {}).sort((a, b) => a[1].length - b[1].length);
    const name = (id) => esc(id === s.me ? 'Tú' : playerById(s, id).name);
    const row = (id, n, top) => `<div class="wr-racer ${id === s.me ? 'me' : ''}" title="${esc(playerById(s, id).name)}">
        <span class="rk ${top ? 'top' : ''}">${top ? 1 : 2 + rest.findIndex(([, c]) => c.length === n)}</span>${spr(playerById(s, id).avatar, 2)}<span class="nm">${name(id)}</span><b>${top ? 'Ganó' : cardsN(n)}</b>
      </div>`;
    sfx.fanfare();
    confetti(2500);
    el.innerHTML = `
      <div class="prep wr rv rs oc-end g-ocho">
        <div class="box prep-box">
          <header class="pp-hero">
            <span class="pp-art">${pfp(w.avatar, 4, { crown: true })}</span>
            <div class="pp-about"><h2>${mine ? '¡Ganaste la partida!' : `¡${esc(w.name)} ganó la partida!`}</h2><p>${mine ? 'Te quedaste sin cartas primero.' : 'Se quedó sin cartas primero.'}</p></div>
          </header>
          <div class="oc-lefts" data-lefts>
            ${rest
              .map(
                ([id, cards]) => `<section class="oc-left">
                  <header>${spr(playerById(s, id).avatar, 2)}<b>${name(id)}</b><span>${cardsN(cards.length)}</span></header>
                  <div>${cards.map((c) => cardHTML(c, { cls: 'mini' })).join('')}</div>
                </section>`,
              )
              .join('')}
          </div>
          <div class="wr-side">
            <section class="wr-players">
              <div class="set-head"><h4>Tabla final</h4></div>
              <div class="wr-racers">${row(g.result.winner, 0, true)}${rest.map(([id, c]) => row(id, c.length)).join('')}</div>
            </section>
            <div class="rv-go" data-actions></div>
          </div>
        </div>
      </div>`;
    fitWindow(() => this.layout());
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-again]')) {
        sfx.click();
        api.game('setup');
      }
      if (e.target.closest('[data-change]')) api.closeGame();
    });
  },

  layout() {
    const list = document.querySelector('#screen [data-lefts]');
    if (!list) return;
    list.classList.remove('scrolls');
    list.classList.toggle('scrolls', list.scrollHeight > list.clientHeight + 1);
  },

  update(api) {
    const s = api.state;
    patch(
      document.querySelector('#screen [data-actions]'),
      api.isHost()
        ? `<button type="button" class="btn" data-change>Cambiar de juego</button><button type="button" class="btn green rv-ready" data-again>Otra partida</button>`
        : `<p class="rs-wait">Esperando a que ${esc(playerById(s, s.hostId).name)} siga…</p>`,
    );
    this.layout();
  },

  unmount: clearFit,
};
