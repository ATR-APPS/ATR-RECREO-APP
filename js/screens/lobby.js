import { spr } from '../pixel.js?v=9060d69';
import { sfx } from '../sfx.js?v=9060d69';
import { esc, patch, pfp, playerById, toast, playerCards, onlineLabel } from '../ui.js?v=9060d69';
import { fitWindow, clearFit, gridFit, spans } from '../fit.js?v=9060d69';

export function playersList(api) {
  const s = api.state;
  return s.players
    .slice()
    .sort((a, b) => Number(b.online) - Number(a.online))
    .map(
      (p) => `<div class="player ${p.id === s.me ? 'me' : ''} ${p.online ? '' : 'off'}">
        ${pfp(p.avatar, 2, { crown: p.id === s.hostId })}
        <span class="name">${esc(p.name)}</span>
        ${p.id === s.me ? '<span class="badge">Tú</span>' : ''}
        <span class="dot ${p.online ? '' : 'off'}" title="${p.online ? 'Conectado' : 'Desconectado'}"></span>
      </div>`,
    )
    .join('');
}

export function inviteCard() {
  return `
    <div class="box shadow stack">
      <div class="row between">
        <h3>Jugadores</h3>
        <span class="small muted" data-count></span>
      </div>
      <div class="players" data-players></div>
      <div class="divider"></div>
      <p class="small">Pásales este enlace para que entren directo:</p>
      <div class="row nowrap">
        <input class="field small grow" data-link readonly aria-label="Enlace de invitación">
        <button class="btn yellow small" data-copy>Copiar</button>
      </div>
      <button class="btn small block" data-share hidden>Compartir…</button>
    </div>`;
}

export function wireInvite(el, api) {
  el.querySelector('[data-copy]')?.addEventListener('click', async () => {
    const link = api.inviteLink();
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      const i = el.querySelector('[data-link]');
      i.select();
      document.execCommand('copy');
    }
    sfx.pop();
    toast('¡Enlace copiado! Mándaselo a tus amigos');
  });
  const share = el.querySelector('[data-share]');
  if (share && navigator.share) {
    share.hidden = false;
    share.addEventListener('click', () => navigator.share({ title: 'Recreo', text: `¡Vente a jugar! Sala ${api.state.code}`, url: api.inviteLink() }).catch(() => {}));
  }
}

export function updateInvite(el, api) {
  const s = api.state;
  patch(el.querySelector('[data-players]'), playersList(api));
  const online = s.players.filter((p) => p.online).length;
  patch(el.querySelector('[data-count]'), `${online} conectad${online === 1 ? 'o' : 'os'}`);
  const link = el.querySelector('[data-link]');
  if (link && link.value !== api.inviteLink()) link.value = api.inviteLink();
}

// Para agregar un juego basta con sumarlo aquí: la sala se reacomoda sola.
export const GAMES = [
  { id: 'basta', name: 'Basta', icon: 'hoja', desc: 'Una letra, una palabra por categoría.', players: '1 a 8 jugadores', max: 8, bots: true },
  { id: 'ocho', name: 'Ocho Loco', icon: 'cartas', desc: 'Iguala color o número y quédate sin cartas.', players: '2 a 4 jugadores', max: 4, bots: true },
  { id: 'naval', name: 'Guerra naval', icon: 'barco', desc: 'Esconde tu flota y hunde la del otro a ciegas.', players: '2 jugadores', max: 2, bots: true },
  // Todavía no existen: soon enseña la tarjeta con "Pronto" y no deja elegirla
  { id: 'ajedrez', name: 'Ajedrez', icon: 'caballo', desc: 'Mueve tus piezas y acorrala al rey.', players: '2 jugadores', max: 2, soon: true },
  { id: 'serpientes', name: 'Serpientes y escaleras', icon: 'serpiente', desc: 'Tira el dado y cuídate de las serpientes.', players: '2 a 4 jugadores', max: 4, soon: true },
  { id: 'scrabble', name: 'Scrabble', icon: 'letras', desc: 'Arma palabras cruzadas con tus fichas.', players: '2 a 4 jugadores', max: 4, soon: true },
  { id: 'domino', name: 'Dominó', icon: 'domino', desc: 'Junta los números y quédate sin fichas.', players: '2 a 4 jugadores', max: 4, soon: true },
  { id: 'gato', name: 'Gato', icon: 'tablero', desc: 'Pon tres en línea antes que el otro.', players: '2 jugadores', max: 2, soon: true },
];

const CARD = { w: 285, h: 92, max: 132 }; // siempre completa, con descripción
const SHOWN = 6; // juegos a la vista; los demás, con scroll dentro de su recuadro
const SEATS = 6; // jugadores a la vista; si hay más, scroll

let laid = ''; // con qué datos se acomodó la última vez

export function mount(el, api) {
  laid = '';
  el.innerHTML = `
    <div class="lobby">
      <div class="box lobby-box">
        <section class="lb-games">
          <header class="lb-head">
            <div>
              <h2 class="game-title">Elige un juego</h2>
              <p class="small muted" data-hint></p>
            </div>
          </header>
          <div class="lb-area" data-area><div class="game-pick" data-games></div></div>
        </section>

        <section class="lb-side">
          <div class="set-head"><h4>Jugadores</h4><span class="muted small" data-pcount></span></div>
          <div class="lb-seats" data-seats><div class="pgrid" data-pgrid></div></div>
        </section>
      </div>
    </div>`;
  el.addEventListener('click', (e) => {
    const c = e.target.closest('[data-game]');
    if (!c) return;
    const game = GAMES.find((g) => g.id === c.dataset.game);
    if (game?.soon) {
      toast(`${game.name}: muy pronto`);
      return;
    }
    if (!api.isHost()) {
      toast('Sólo el anfitrión elige el juego');
      return;
    }
    sfx.land();
    api.selectGame(c.dataset.game);
  });
  fitWindow(() => layout(api));
}

export function unmount() {
  clearFit();
}

export function update(api) {
  const el = document.getElementById('screen');
  const s = api.state;
  const host = playerById(s, s.hostId);
  patch(el.querySelector('[data-pcount]'), onlineLabel(s));
  // Aquí sólo se elige juego: se invita ya dentro de él. Sin nadie más, los juegos usan todo el ancho
  el.querySelector('.lobby-box').classList.toggle('solo', s.players.length < 2);
  patch(el.querySelector('[data-pgrid]'), playerCards(s, { min: 0 }));
  const hint = api.isHost() ? 'Toca uno para empezar.' : `Esperando a que <b>${esc(host.name)}</b> elija el juego…`;
  patch(el.querySelector('[data-hint]'), hint);
  // Sólo se reacomoda si algo cambia de tamaño: si no, un mensaje del chat cortaría el scroll
  const now = [GAMES.length, s.players.length, hint].join('|');
  if (now !== laid) layout(api);
  laid = now;
}

// Mide el espacio libre y acomoda jugadores y juegos. La página nunca tiene scroll;
// si no cabe todo, sólo se mueven por dentro la lista de juegos y la de jugadores.
function layout(api) {
  const el = document.getElementById('screen');
  const box = el.querySelector('.lobby-box');
  if (!box || !api.state) return;
  const area = el.querySelector('[data-area]');
  const seats = el.querySelector('[data-seats]');
  const grid = el.querySelector('[data-games]');
  const pgrid = el.querySelector('[data-pgrid]');
  const land = document.getElementById('app').classList.contains('fit-land');
  const u = window.innerWidth < 700 ? 3 : 4;
  const top = area.scrollTop;
  const seatsTop = seats.scrollTop;

  // Primero, el panel a todo el alto para saber cuánto hay
  box.classList.add('measure');
  area.classList.remove('scrolls');
  area.style.height = seats.style.height = '';

  const n = api.state.players.length;
  seats.classList.toggle('scrolls', n > SEATS);
  // En vertical los jugadores van abajo con alto fijo; en horizontal, junto a los juegos (al final)
  if (!land) seatGrid(seats, pgrid, seatsBelow(seats.clientWidth, n), 8);

  // El contorno y la sombra de las tarjetas (1u a los lados, 3u abajo) también ocupan
  const gx = u * 5;
  const gy = u * 6;
  const H = area.clientHeight - u * 4;
  const measure = () => {
    const css = getComputedStyle(grid);
    const W = grid.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
    return { W, ...gridFit(GAMES.length, SHOWN, W, H, gx, gy, CARD) };
  };
  let fit = measure();
  if (fit.scroll) {
    area.classList.add('scrolls'); // la barra también ocupa ancho
    fit = measure();
  }
  const sp = spans(GAMES.length, fit.cols);
  const cardW = (fit.W - (fit.cols - 1) * gx) / fit.cols;
  grid.classList.toggle('narrow', cardW < 480);
  grid.classList.toggle('tiny', cardW < CARD.w);
  grid.style.gridTemplateColumns = `repeat(${sp.tracks}, minmax(0, 1fr))`;
  grid.style.gridAutoRows = `${fit.h}px`;
  grid.style.gap = `${gy}px ${gx}px`;
  patch(grid, GAMES.map((g, i) => gameCard(g, api.isHost(), i < sp.from ? sp.normal : sp.last)).join(''));

  // Y ahora el panel se ajusta a lo que de verdad usa
  const used = fit.rows * fit.h + (fit.rows - 1) * gy + u * 4;
  area.style.height = `${used + parseFloat(getComputedStyle(area).paddingTop)}px`;
  // Misma separación que se ve entre tarjetas: con 3 filas de juegos, cada una queda a la par de una de jugadores
  const gap = gy - u * 4;
  if (land) seatGrid(seats, pgrid, seatsBeside(used, gap, n), gap);
  box.classList.remove('measure');
  area.scrollTop = top;
  seats.scrollTop = seatsTop;
}

// Se ven SEATS jugadores; si hay más, scroll dentro de su recuadro.
function seatGrid(seats, pgrid, { mode, cols, rows, h }, gap) {
  pgrid.classList.toggle('one', cols === 1);
  pgrid.dataset.mode = mode;
  pgrid.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
  pgrid.style.gridAutoRows = `${h}px`;
  pgrid.style.gap = `${gap}px`;
  seats.style.height = `${rows * h + (rows - 1) * gap}px`;
}

// Jugadores debajo de los juegos (ventana vertical).
function seatsBelow(W, n) {
  const seen = Math.min(n, SEATS);
  if (W >= 520) return { mode: 'l', cols: seen, rows: 1, h: 100 };
  const cols = seen === 2 ? 2 : 3;
  return { mode: 'm', cols, rows: Math.ceil(seen / cols), h: 44 };
}

// Jugadores al lado de los juegos: miden exactamente lo mismo que la lista (H).
function seatsBeside(H, gap, n) {
  const h = (H - 2 * gap) / 3;
  return { mode: h >= 108 ? 'l' : h >= 62 ? 'mini' : 'm', cols: n > 3 ? 2 : 1, rows: 3, h };
}

function gameCard(g, host, span) {
  const cls = `${g.soon ? 'soon' : ''} ${g.name.length > 16 ? 'long' : ''}`;
  return `<button class="game-card g-${g.id} ${cls}" data-game="${g.id}" style="grid-column:span ${span}" ${host && !g.soon ? '' : 'aria-disabled="true"'}>
    <span class="gart">${spr(g.icon, 4)}</span>
    <span class="ginfo">
      <span class="gname">${g.name}</span>
      <span class="gdesc">${g.desc}</span>
      <span class="gmeta"><span>${g.players}</span>${g.soon ? '<span class="gsoon">Pronto</span>' : g.bots ? '<span>Con bots</span>' : ''}</span>
    </span>
  </button>`;
}
